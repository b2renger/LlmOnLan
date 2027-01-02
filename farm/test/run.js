// Minimal dependency-free unit tests for the pure pieces of the farm CLI
// (config validation, LiteLLM generation, snapshot, ollama helpers). Run with
// `npm test` in farm/. Network-touching commands are smoke-tested separately.

// Strict, so a test means the same on every Node (night n° 24): the legacy loose deepEqual takes [null] as equal to
// ['flint'] on Node 24 and 26 and not on 25, so the Spark's Node failed a test this box passed.
const assert = require('assert').strict;
const yaml = require('js-yaml');
const fs = require('fs');
const os = require('os');
const path = require('path');

let passed = 0;
const tests = [];
// Collect tests, then run them (awaiting each) in the IIFE at the bottom so async
// test fns are handled correctly alongside the sync ones.
const test = (name, fn) => tests.push({ name, fn });

// ---- config ----------------------------------------------------------------
const { defaultConfig, ConfigSchema } = require('../src/config');

test('defaultConfig materializes all defaults', () => {
    const c = defaultConfig();
    assert.equal(c.proxy.port, 4000);
    assert.equal(c.beacon.group, '239.255.43.10');
    assert.notEqual(c.beacon.group, '239.255.42.99', 'must differ from ComfyQ');
    assert.equal(c.ollama.hosts[0], 'http://127.0.0.1:11434');
    assert.equal(c.litellm.provider, 'ollama_chat');
    assert.ok(c.models.length >= 1);
});

test('config rejects unknown keys (strict)', () => {
    const r = ConfigSchema.safeParse({ bogus: 1 });
    assert.equal(r.success, false);
});

test('config rejects a non-url ollama host', () => {
    const r = ConfigSchema.safeParse({ ollama: { hosts: ['not a url'] } });
    assert.equal(r.success, false);
});

test('config: classify and stt are strict like every other section (a typo is said, not dropped; review 2026-11-05)', () => {
    for (const k of ['classify', 'stt']) {
        assert.equal(ConfigSchema.safeParse({ [k]: { enable: true } }).success, false, `${k}: "enable" is a typo`);
        assert.equal(ConfigSchema.safeParse({ [k]: { enabled: true } }).success, true, k);
    }
});

test('lol init and lol install scaffold only what differs from the defaults: the name (review 2026-11-05)', () => {
    // A full default froze vllm.version 0.30.0 into CLI farms: never offered Update vLLM, Flint refused.
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'lol-init-'));
    const was = process.cwd();
    const quiet = console.log; const said = []; console.log = (m) => { said.push(String(m)); };
    try {
        process.chdir(dir);
        assert.equal(require('../src/commands/init').run([]), 0);
        // Its closing hint names the schema's own preinstall (it said Qwen3.8-27B while the default was gemma4:12b).
        const hint = said.find((l) => l.includes('preinstall')) || '';
        for (const m of defaultConfig().preinstall) assert.ok(hint.includes(m.id), `the hint names ${m.id}: ${hint}`);
        assert.ok(!/Qwen3\.8/.test(hint), `no stale model in the hint: ${hint}`);
        const raw = JSON.parse(fs.readFileSync(path.join(dir, 'lol.config.json'), 'utf8'));
        assert.deepEqual(Object.keys(raw), ['name']);
        const c = ConfigSchema.parse(raw);
        assert.equal(c.vllm.version, defaultConfig().vllm.version, 'every other key follows the farm');
    } finally { console.log = quiet; process.chdir(was); fs.rmSync(dir, { recursive: true, force: true }); }
    const inst = fs.readFileSync(path.join(__dirname, '..', 'src', 'commands', 'install.js'), 'utf8');
    assert.ok(/writeConfig\(target, file\);/.test(inst) && /require\('\.\/init'\)\.scaffold\(\)/.test(inst), 'lol install writes the same');
});

test('lol.config.example.json holds the keys a developer edits, at their defaults: copied, it changes nothing (review 2026-11-05)', () => {
    // It used to turn llama.cpp on and pin both contexts to 16384.
    const ex = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'lol.config.example.json'), 'utf8'));
    const got = ConfigSchema.parse(ex);
    assert.equal(got.proxy.masterKey, null, 'no password: an open farm');
    delete got.proxy.masterKey;   // null and absent mean the same (no password)
    assert.deepEqual(got, ConfigSchema.parse({ name: ex.name }));
    assert.ok(!('library' in (ex.llamacpp || {})) && !('version' in (ex.vllm || {})), 'no list or version a copy would freeze');
});

// ---- litellm generation ----------------------------------------------------
const { buildLitellmConfig, toYaml, modelSupportsVision, servedEntries } = require('../src/litellm');

test('litellm config = models × hosts deployments', () => {
    const c = defaultConfig();
    c.llamacpp.enabled = false;   // this test pins the Ollama routing path
    c.models = [{ id: 'gemma4:12b', default: true }, { id: 'qwen3:8b' }];
    c.ollama.hosts = ['http://a:11434', 'http://b:11434'];
    const doc = buildLitellmConfig(c);
    assert.equal(doc.model_list.length, 4, '2 models × 2 hosts');
    // Same model_name across hosts → router load-balances.
    const gemma = doc.model_list.filter((d) => d.model_name === 'gemma4:12b');
    assert.equal(gemma.length, 2);
    assert.equal(gemma[0].litellm_params.model, 'ollama_chat/gemma4:12b');
    assert.ok(['http://a:11434', 'http://b:11434'].includes(gemma[0].litellm_params.api_base));
    // Context window rides the routing (→ Ollama options.num_ctx on EVERY host) —
    // this is what makes ollama.contextLength apply per request + panel-adjustable.
    assert.equal(gemma[0].litellm_params.num_ctx, 16384);
    // least-busy = live-load routing: a box mid-generation stops receiving new
    // work while an idle deployment takes it (the PAIR idea, inside LiteLLM).
    assert.equal(doc.router_settings.routing_strategy, 'least-busy');
    assert.equal(doc.litellm_settings.telemetry, false);
    // Two hosts → somewhere to fail over to → the fast cooldown stays on.
    assert.equal(doc.router_settings.allowed_fails, 1);
    assert.ok(!('disable_cooldowns' in doc.router_settings));
});

test('litellm: a one-box farm never cools its only deployment (one glitch locked everyone out 60 s)', () => {
    // allowed_fails puts LiteLLM on its legacy cooldown path, which ignores its own
    // single-deployment rule — so with nowhere to fail over to, cooldowns are off.
    const one = defaultConfig();
    one.llamacpp.enabled = false;
    one.models = [{ id: 'gemma4:12b', default: true }, { id: 'qwen3:8b' }];   // 2 models, ONE host each
    assert.equal(buildLitellmConfig(one).router_settings.disable_cooldowns, true);
    const ext = defaultConfig();
    ext.external.enabled = true;
    const doc = buildLitellmConfig(ext);
    assert.equal(doc.model_list.filter((d) => d.model_name === ext.external.alias).length, 1);
    assert.equal(doc.router_settings.disable_cooldowns, true);
    // A coordinator peer adds a second deployment of the served name → failover → cooldown back on.
    const coord = buildLitellmConfig(defaultConfig(), [{ openaiBaseUrl: 'http://peer:4000/v1', models: [defaultConfig().models[0].id] }]);
    const counts = {};
    for (const d of coord.model_list) counts[d.model_name] = (counts[d.model_name] || 0) + 1;
    assert.ok(Object.values(counts).some((n) => n > 1), 'the peer is a second deployment of the served name');
    assert.ok(!('disable_cooldowns' in coord.router_settings));
});

test('litellm master_key only present when configured', () => {
    const c = defaultConfig();
    assert.ok(!('master_key' in buildLitellmConfig(c).general_settings));
    // A client that leaves frees the engine slot on non-streaming calls too (test/litellm-cancel.js, plan 0.0).
    assert.equal(buildLitellmConfig(c).general_settings.cancel_on_disconnect, true);
    c.proxy.masterKey = 'sk-secret';
    assert.equal(buildLitellmConfig(c).general_settings.master_key, 'sk-secret');
});

test('generated yaml round-trips', () => {
    const c = defaultConfig();
    c.llamacpp.enabled = false;   // this test pins the Ollama routing path
    const doc = buildLitellmConfig(c);
    const parsed = yaml.load(toYaml(doc));
    assert.deepEqual(parsed.model_list[0].model_name, c.models[0].id);
});

test('vision-capable models are inferred from the tag', () => {
    for (const id of ['gemma4:12b', 'gemma-4', 'llava:13b', 'llama3.2-vision', 'qwen2.5vl:7b', 'qwen2-vl', 'minicpm-v', 'moondream'])
        assert.equal(modelSupportsVision({ id }), true, `${id} should be vision`);
    for (const id of ['qwen2.5-coder:7b', 'llama3.1:8b', 'qwen3:8b', 'mistral:7b'])
        assert.equal(modelSupportsVision({ id }), false, `${id} should be text-only`);
});

test('explicit vision flag overrides tag inference', () => {
    assert.equal(modelSupportsVision({ id: 'qwen2.5-coder:7b', vision: true }), true);
    assert.equal(modelSupportsVision({ id: 'gemma4:12b', vision: false }), false);
});

test('what Ollama says a model takes outranks its name; the file\'s own flag outranks both (D-F4)', async () => {
    const { noteCapabilities } = require('../src/litellm');
    // Ids no other test uses: the learned answers live in the module for the farm's life.
    assert.equal(modelSupportsVision({ id: 'gemma3:12b-dF4' }), false, 'the name pattern misses gemma3');
    noteCapabilities('gemma3:12b-dF4', ['completion', 'vision']);
    assert.equal(modelSupportsVision({ id: 'gemma3:12b-dF4' }), true, 'Ollama says it sees');
    noteCapabilities('qwen3.8-27b-iq2xxs-dF4', ['completion', 'tools', 'thinking']);
    assert.equal(modelSupportsVision({ id: 'qwen3.8-27b-iq2xxs-dF4' }), false, 'a GGUF imported without its projector: the name lied');
    assert.equal(modelSupportsVision({ id: 'gemma3:12b-dF4', vision: false }), false, 'the file wins');
    noteCapabilities('mistral:7b-dF4', null);
    assert.equal(modelSupportsVision({ id: 'mistral:7b-dF4' }), false, 'an Ollama too old to say: the name');
    // showModel passes the capabilities on (the fake Ollama answers ['completion']).
    const fake = await require('./fake-ollama').startFakeOllama(0);
    try {
        const meta = await require('../src/ollama').showModel(`http://127.0.0.1:${fake.server.address().port}`, 'x');
        assert.deepEqual(meta && meta.capabilities, ['completion']);
    } finally { await fake.close(); }
    // lol up learns before every routing write that starts LiteLLM: the boot's and restartProxy's.
    const up = fs.readFileSync(path.join(__dirname, '..', 'src', 'commands', 'up.js'), 'utf8');
    assert.ok(/await learnVision\(\);\s*const yamlPath = writeLitellmConfig\(/.test(up), 'the boot learns, then writes');
    assert.ok(/await learnVision\(\);\s*writeLitellmConfig\(config, yamlPath, peers\);\s*await killTree/.test(up), 'restartProxy learns, then writes');
});

test('litellm flags supports_vision so the proxy keeps images (drop_params)', () => {
    const c = defaultConfig();
    c.llamacpp.enabled = false;   // these exercise the OLLAMA engine's routing
    c.models = [{ id: 'gemma4:12b', default: true }, { id: 'qwen2.5-coder:7b' }];
    const doc = buildLitellmConfig(c);
    const gemma = doc.model_list.find((d) => d.model_name === 'gemma4:12b');
    const coder = doc.model_list.find((d) => d.model_name === 'qwen2.5-coder:7b');
    assert.equal(gemma.model_info.supports_vision, true, 'gemma4 is multimodal');
    assert.ok(!coder.model_info, 'a text-only model carries no vision flag');
});

test('coordinator peers: never itself, one entry per farm id (the newest host wins), dropped once unheard past ttl (review 2026-11-05)', async () => {
    const { PeerListener } = require('../src/peerListener');
    const pl = new PeerListener({ selfId: 'me', ttlMs: 30 });   // no start(): no socket, _merge as a beacon would
    pl._merge({ v: 1, id: 'me', name: 'This farm' }, '10.0.0.1');
    pl._merge({ v: 1, id: 'peer', name: 'Peer' }, '10.0.0.2');
    pl._merge({ id: 'old', name: 'no v' }, '10.0.0.3');
    pl._merge({ v: 1, name: 'no id' }, '10.0.0.4');
    assert.deepEqual(pl.getPeers().map((p) => [p.snap.id, p.host]), [['peer', '10.0.0.2']], 'itself and malformed snapshots are left out');
    pl._merge({ v: 1, id: 'peer', name: 'Peer' }, '10.0.1.2');   // the same farm heard on another address
    assert.deepEqual(pl.getPeers().map((p) => [p.snap.id, p.host]), [['peer', '10.0.1.2']], 'one entry per id');
    await new Promise((r) => setTimeout(r, 60));
    assert.deepEqual(pl.getPeers(), [], 'unheard past ttl: dropped');
    assert.equal(pl.peers.size, 0, 'and forgotten');
});

test('coordinator config default is false', () => {
    assert.equal(defaultConfig().coordinator, false);
});

test('coordinator aggregates peer farms as openai deployments', () => {
    const c = defaultConfig();
    c.llamacpp.enabled = false;   // these exercise the OLLAMA engine's routing
    c.models = [{ id: 'gemma4:12b', default: true }];
    c.ollama.hosts = ['http://127.0.0.1:11434'];
    const peers = [
        { openaiBaseUrl: 'http://10.0.0.9:4000/v1', models: [{ id: 'gemma4:12b' }] },
        { openaiBaseUrl: 'http://10.0.0.8:4000/v1', models: ['gemma4:12b'] }, // string form too
    ];
    const deps = buildLitellmConfig(c, peers).model_list.filter((d) => d.model_name === 'gemma4:12b');
    assert.equal(deps.length, 3, '1 local + 2 peers all share the model_name → router balances');
    const peerDep = deps.find((d) => d.litellm_params.api_base === 'http://10.0.0.9:4000/v1');
    assert.equal(peerDep.litellm_params.model, 'openai/gemma4:12b', 'peer talks OpenAI, not ollama_chat');
    assert.ok(peerDep.litellm_params.api_key, 'peer deployment carries a key string');
    assert.equal(peerDep.model_info.supports_vision, true, 'vision preserved on peer deployments');
});

test('coordinator skips a peer that does not serve the model', () => {
    const c = defaultConfig();
    c.llamacpp.enabled = false;   // Ollama-engine routing
    c.models = [{ id: 'gemma4:12b', default: true }];
    const peers = [{ openaiBaseUrl: 'http://10.0.0.7:4000/v1', models: [{ id: 'llama3.1:8b' }] }];
    const deps = buildLitellmConfig(c, peers).model_list.filter((d) => d.model_name === 'gemma4:12b');
    assert.equal(deps.length, 1, 'only the local host; the peer serves a different model');
});

test('modelAlias config default is null', () => {
    assert.equal(defaultConfig().modelAlias, null);
});

test('global modelAlias renames the DEFAULT model; other picked models still serve', () => {
    const c = defaultConfig();
    c.models = [{ id: 'qwen3.6:35b', default: true }, { id: 'gemma4:12b' }];
    c.modelAlias = 'assistant';
    const e = servedEntries(c);
    assert.equal(e.length, 2, 'multi-pick no longer collapses to one');
    assert.deepEqual(e.map((x) => x.servedName), ['assistant', 'gemma4:12b']);
    assert.equal(e[0].underlying, 'qwen3.6:35b', 'alias is backed by the default picked model');
    assert.equal(e[0].isDefault, true);
});

test('per-model alias serves role names; wins over the global alias', () => {
    const c = defaultConfig();
    c.modelAlias = 'assistant';
    c.models = [
        { id: 'gemma4:12b', default: true },                     // → global alias
        { id: 'qwen2.5-coder:14b', alias: 'coder' },             // → own alias
    ];
    const e = servedEntries(c);
    assert.deepEqual(e.map((x) => x.servedName), ['assistant', 'coder']);
    c.models[0].alias = 'chat';                                  // own alias beats global
    assert.equal(servedEntries(c)[0].servedName, 'chat');
});

test('multi-alias flows into litellm model_names and the snapshot', () => {
    const c = defaultConfig();
    c.llamacpp.enabled = false;   // this test pins the Ollama alias path
    c.models = [
        { id: 'gemma4:12b', default: true, alias: 'assistant' },
        { id: 'qwen2.5-coder:14b', alias: 'coder' },
    ];
    const names = buildLitellmConfig(c).model_list.map((d) => d.model_name);
    assert.deepEqual(names, ['assistant', 'coder']);
    const snap = buildSnapshot(c, { proxyUp: true, hostsUp: 1 });
    assert.deepEqual(snap.models, [
        { id: 'assistant', underlying: 'gemma4:12b', default: true, catalog: 'gemma-4-12b', plain: true },
        { id: 'coder', underlying: 'qwen2.5-coder:14b', default: false, plain: false },
    ]);
});

test('a picked model keeps its config explicit vision flag (not just alias)', async () => {
    const c = defaultConfig();
    c.models = [{ id: 'my-multimodal:latest', vision: true, alias: 'assistant', default: true }];
    const got = await selectModels(c, [], ['--model', 'my-multimodal:latest']);
    assert.equal(got[0].vision, true, 'explicit vision survives the pick (else images get dropped)');
    assert.equal(got[0].alias, 'assistant');
    // and it flows to supports_vision even though the tag regex can't infer it
    const dep = buildLitellmConfig({ ...c, models: got }).model_list[0];
    assert.equal(dep.model_info.supports_vision, true);
});

test('--model id=alias attaches the alias; interactive picks keep config aliases', async () => {
    const c = defaultConfig();
    c.models = [{ id: 'qwen2.5-coder:14b', alias: 'coder', default: true }];
    const got = await selectModels(c, [], ['--model', 'qwen3:8b=assistant,qwen2.5-coder:14b']);
    assert.deepEqual(got, [
        { id: 'qwen3:8b', default: true, alias: 'assistant' },    // explicit =alias
        { id: 'qwen2.5-coder:14b', default: false, alias: 'coder' }, // config alias kept
    ]);
});

test('alias mode: litellm exposes the alias as model_name, routed to the real model', () => {
    const c = defaultConfig();
    c.llamacpp.enabled = false;   // this test pins the Ollama routing path
    c.models = [{ id: 'qwen3.6:35b', default: true }];
    c.ollama.hosts = ['http://127.0.0.1:11434'];
    c.modelAlias = 'assistant';
    const doc = buildLitellmConfig(c);
    assert.equal(doc.model_list.length, 1);
    assert.equal(doc.model_list[0].model_name, 'assistant', 'clients see the stable alias');
    assert.equal(doc.model_list[0].litellm_params.model, 'ollama_chat/qwen3.6:35b', 'routed to the real model');
});

// ---- litellm command resolution (proc) -------------------------------------
const { resolveLitellmCommand, venvLitellmPath } = require('../src/proc');

test('resolveLitellmCommand honors an explicit litellm.command', () => {
    const c = defaultConfig();
    c.litellm.command = '/opt/litellm/bin/litellm';
    assert.equal(resolveLitellmCommand(c), '/opt/litellm/bin/litellm');
});

test('resolveLitellmCommand defaults to the .venv litellm, else PATH', () => {
    const c = defaultConfig(); // litellm.command defaults to 'litellm'
    assert.equal(resolveLitellmCommand(c), venvLitellmPath() || 'litellm');
});

// ---- snapshot --------------------------------------------------------------
const { buildSnapshot } = require('../src/snapshot');

test('snapshot carries the discovery contract', () => {
    const c = defaultConfig();
    c.llamacpp.enabled = false;   // Ollama-only path; llamacpp advertising has its own test
    const s = buildSnapshot(c, { proxyUp: true, hostsUp: 1, hostsTotal: 1 });
    assert.equal(s.v, 1);
    assert.ok(s.id && s.id.length >= 8);
    assert.equal(s.proxyPort, 4000);
    assert.equal(s.httpPort, 41997, 'admin/discovery port advertised for the admin page URL');
    assert.ok(s.openaiBaseUrl.endsWith(':4000/v1'));
    assert.equal(s.requiresKey, false);
    assert.equal(s.healthy, true);
    // The snapshot advertises SERVED names (aliases when set), with the real ollama
    // tag alongside as `underlying`. Asserting both pins the alias contract — a chat
    // binds to the served name, so it must stay stable while `underlying` changes.
    assert.deepEqual(s.models.map((m) => m.id), servedEntries(c).map((e) => e.servedName));
    assert.deepEqual(s.models.map((m) => m.underlying), c.models.map((m) => m.id));
});

// ---- ollama helpers --------------------------------------------------------
const ollama = require('../src/ollama');

test('normalizeHost adds scheme + default port', () => {
    assert.equal(ollama.normalizeHost('10.0.0.5'), 'http://10.0.0.5:11434');
    assert.equal(ollama.normalizeHost('http://x:9999'), 'http://x:9999');
});

test('hasModel tolerates implicit :latest', () => {
    assert.equal(ollama.hasModel(['gemma4:latest'], 'gemma4'), true);
    assert.equal(ollama.hasModel(['gemma4:12b'], 'gemma4:12b'), true);
    assert.equal(ollama.hasModel(['gemma4:latest'], 'gemma4:12b'), false);
});

// ---- model picker ----------------------------------------------------------
const { parseModelFlag, selectModels } = require('../src/modelPicker');

test('parseModelFlag reads --model / -m / --model= (comma lists)', () => {
    assert.deepEqual(parseModelFlag(['--model', 'gemma4:12b']), ['gemma4:12b']);
    assert.deepEqual(parseModelFlag(['-m', 'a,b,c']), ['a', 'b', 'c']);
    assert.deepEqual(parseModelFlag(['--model=x']), ['x']);
    assert.deepEqual(parseModelFlag(['up']), []);
    assert.deepEqual(parseModelFlag(['--model', '--coordinator']), [], 'a following flag is not the value');
});

test('selectModels: --model wins with no prompt', async () => {
    const got = await selectModels(defaultConfig(), [], ['--model', 'qwen3:8b']);
    assert.deepEqual(got, [{ id: 'qwen3:8b', default: true }]);
});

test('selectModels: --no-pick keeps the config catalog', async () => {
    const c = defaultConfig();
    assert.deepEqual(await selectModels(c, [], ['--no-pick']), c.models);
});

test('selectModels: no reachable models / non-interactive keeps the config catalog', async () => {
    // Empty host list → no installed models → config catalog (never prompts).
    const c = defaultConfig();
    assert.deepEqual(await selectModels(c, [], []), c.models);
});

test('snapshot carries host hardware + usage when provided', () => {
    const c = defaultConfig();
    const s = buildSnapshot(c, {
        proxyUp: true, hostsUp: 1, hostsTotal: 1, loaded: ['gemma4:latest'],
        host: { gpu: 'RTX A6000', vramGb: 48, ramGb: 128, cpuCores: 32 },
        gpu: { gpuUtil: 42, vramUsedGb: 10.5, vramTotalGb: 48 },
    });
    assert.equal(s.host.gpu, 'RTX A6000');
    assert.equal(s.host.vramGb, 48);
    assert.equal(s.usage.gpuUtil, 42);
    assert.equal(s.usage.vramUsedGb, 10.5);
    assert.deepEqual(s.usage.loaded, ['gemma4:latest']);
});

test('snapshot host/usage default to null/empty when absent', () => {
    const s = buildSnapshot(defaultConfig(), { proxyUp: true, hostsUp: 1 });
    assert.equal(s.host, null);
    assert.equal(s.usage.gpuUtil, null);
    assert.deepEqual(s.usage.loaded, []);
});

test('alias mode: snapshot advertises the alias id, stable across model swaps', () => {
    const c = defaultConfig();
    c.llamacpp.enabled = false;   // this test pins the Ollama alias path
    c.modelAlias = 'assistant';
    c.models = [{ id: 'qwen3.6:35b', default: true }];
    assert.deepEqual(buildSnapshot(c, { proxyUp: true, hostsUp: 1 }).models, [{ id: 'assistant', underlying: 'qwen3.6:35b', default: true, catalog: 'qwen3.6-35b-a3b', plain: true }]);
    // switch the underlying model → the advertised alias id stays constant (chats
    // don't break), but `underlying` reflects the real model now running.
    c.models = [{ id: 'gemma4:12b', default: true }];
    assert.deepEqual(buildSnapshot(c, { proxyUp: true, hostsUp: 1 }).models, [{ id: 'assistant', underlying: 'gemma4:12b', default: true, catalog: 'gemma-4-12b', plain: true }]);
    // Which model a name is, for the client's own labels (MODEL_LABELS_PLAN, review 2026-12-21 L5): the catalog's id when
    // the name holds one, and `plain` only when the name is that model and nothing else.
    const { identityOf } = require('../src/presets');
    assert.deepEqual(identityOf('qwen4:35b-a3b'), { catalog: 'qwen4-35b-a3b', plain: true });
    assert.deepEqual(identityOf('Qwen4-35B-A3B-MXFP8 · Basalt'), { catalog: 'qwen4-35b-a3b', plain: true });
    assert.deepEqual(identityOf('hf.co/unsloth/Qwen4-35B-A3B-GGUF:Q4_K_M'), { catalog: 'qwen4-35b-a3b', plain: true }, 'the measured model, pulled from the Hub');
    assert.deepEqual(identityOf('Qwen4-35B-A3B-Uncensored-Q4_K_M'), { catalog: 'qwen4-35b-a3b', plain: false }, 'a fine-tune is another model');
    assert.equal(identityOf('qwen4-35b-a3b-abliterated:q4_k_m').plain, false);
    assert.equal(identityOf('Qwen4-8B-Q4_K_M').plain, false, 'another size is not the measured model');
    assert.deepEqual(identityOf('fake-ollama:1b'), { catalog: null, plain: false }, 'a name the catalog does not know');
    c.models = [{ id: 'Qwen4-35B-A3B-Uncensored-Q4_K_M', default: true }];
    c.modelAlias = null;
    const fine = buildSnapshot(c, { proxyUp: true, hostsUp: 1 }).models;
    assert.deepEqual([fine[0].catalog, fine[0].plain], ['qwen4-35b-a3b', false], 'the snapshot says it of each served name');
    assert.deepEqual(schemaErrors(SNAPSHOT_SCHEMA, JSON.parse(JSON.stringify(buildSnapshot(c, { proxyUp: true, hostsUp: 1 })))), [], 'the contract schema has both fields');
});

test('llamacpp backend: its alias is the ONLY advertised model (one engine at a time)', () => {
    const c = defaultConfig();
    c.llamacpp.enabled = true;   // llamacpp is opt-in since the gemma4-on-Ollama default
    const s = buildSnapshot(c, { proxyUp: true, hostsUp: 1 });
    // Owner decision (2026-08-26): the engines are EXCLUSIVE. Advertising the
    // Ollama catalog alongside read as "both are running", and a client picking an
    // Ollama model while llama-server held ~9 GB of a 12 GB card overcommitted
    // VRAM and crawled. The catalog is standby inventory now — advertised only
    // when the Ollama engine is the one serving.
    assert.equal(s.models.length, 1, 'exactly the llama.cpp alias');
    assert.equal(s.models[0].id, 'assistant');
    assert.equal(s.models[0].default, true);
    assert.equal(s.models[0].underlying, 'Qwen3.8-27B-UD-IQ2_S', 'gguf basename as underlying');

    c.llamacpp.enabled = false;
    const o = buildSnapshot(c, { proxyUp: true, hostsUp: 1 });
    assert.ok(o.models.some((m) => m.id === 'gemma4:26b'), 'Ollama engine advertises the catalog');
});

test('snapshot carries coordinator + deployments (default off)', () => {
    const c = defaultConfig();
    const coord = buildSnapshot(c, { proxyUp: true, hostsUp: 1, coordinator: true, deployments: 4 });
    assert.equal(coord.coordinator, true);
    assert.equal(coord.deployments, 4);
    const plain = buildSnapshot(c, { proxyUp: true, hostsUp: 1 });
    assert.equal(plain.coordinator, false);
    assert.equal(plain.deployments, null);
});

// ---- websearch (SearXNG) -----------------------------------------------------
const { buildSettingsYaml } = require('../src/searxng');

test('websearch config defaults: ON, port 8888', () => {
    const c = defaultConfig();
    assert.equal(c.websearch.enabled, true);   // on by default — a fresh farm gets web search
    assert.equal(c.websearch.port, 8888);
});

test('ollama keepAlive defaults to -1 (keep the model warm)', () => {
    assert.equal(defaultConfig().ollama.keepAlive, '-1');
    // Whole-document chat needs a real context window — Ollama's 4096 default
    // silently truncates a 6-page PDF injected via the client's full-context mode.
    // 'auto' (since farm-v0.0.24): probed per box — the largest num_ctx that stays
    // fully in VRAM, floor 16384 (the measured-safe value 2026-08-21). A number
    // still pins it. See the field comment in config.js.
    assert.equal(defaultConfig().ollama.contextLength, 'auto');
    assert.equal(ConfigSchema.parse({ ollama: { contextLength: 32768 } }).ollama.contextLength, 32768);
    assert.throws(() => ConfigSchema.parse({ ollama: { contextLength: 'max' } }));
});

test('ollama keep_alive reaches the ROUTING as a number — the string "-1" broke every chat', () => {
    // Go's api.Duration: JSON number = seconds (negative = forever), JSON string
    // needs a unit. keep_alive:"-1" made Ollama answer `time: missing unit in
    // duration "-1"` on EVERY completion — the whole Ollama engine was down and
    // nothing here noticed, because the old test only checked the key existed.
    const { keepAliveValue } = require('../src/ollama');
    assert.strictEqual(keepAliveValue('-1'), -1);
    assert.strictEqual(keepAliveValue('0'), 0);
    assert.strictEqual(keepAliveValue('300'), 300);
    assert.strictEqual(keepAliveValue('5m'), '5m', 'real durations pass through');
    const c = defaultConfig();
    c.llamacpp.enabled = false;
    const doc = buildLitellmConfig(c);
    const dep = doc.model_list.find((e) => String(e.litellm_params.model).startsWith('ollama'));
    assert.strictEqual(typeof dep.litellm_params.keep_alive, 'number', 'routing must carry a number');
    assert.strictEqual(dep.litellm_params.keep_alive, -1);
    c.ollama.keepAlive = '5m';
    const dep2 = buildLitellmConfig(c).model_list.find((e) => String(e.litellm_params.model).startsWith('ollama'));
    assert.strictEqual(dep2.litellm_params.keep_alive, '5m');
});

test('ollama auto context: num_ctx floors at 16384 until resolved, then follows the probe', () => {
    const c = defaultConfig();               // ollama.contextLength = 'auto'
    c.llamacpp.enabled = false;
    const dep = () => buildLitellmConfig(c).model_list.find((e) => String(e.litellm_params.model).startsWith('ollama'));
    assert.strictEqual(dep().litellm_params.num_ctx, 16384, 'never ship the string, never ship 4096');
    c.ollama.contextResolved = 65536;        // what resolveOllamaContext probed
    assert.strictEqual(dep().litellm_params.num_ctx, 65536);
});

test('searxng settings.yml has json format + a real secret + limiter off', () => {
    const yml = yaml.load(buildSettingsYaml('a'.repeat(64)));
    assert.deepEqual(yml.search.formats.sort(), ['html', 'json'], 'json format is the OWUI-403 gotcha');
    assert.equal(yml.server.secret_key, 'a'.repeat(64));
    assert.notEqual(yml.server.secret_key, 'ultrasecretkey', 'webapp exits on the default key');
    assert.equal(yml.server.limiter, false, 'trusted LAN — no Valkey dependency');
    assert.equal(yml.server.public_instance, false);
    assert.match(buildSettingsYaml('a'), /lol-settings v4/, 'version marker drives the upgrade path');
});

test('searxng v4 (web search v2 + Swisscows): only the probed engines, no Yandex, a school\'s back-off and a bounded wait', () => {
    const yml = yaml.load(buildSettingsYaml('a'.repeat(64)));
    const kept = ['duckduckgo web', 'bing', 'seznam', 'mojeek', 'qwant', 'swisscows', 'wikipedia'];
    assert.deepEqual(yml.use_default_settings.engines.keep_only, kept);
    assert.ok(!kept.includes('yandex') && !kept.includes('duckduckgo'), 'no Yandex (owner); not the CAPTCHA-walled html DuckDuckGo');
    // An engine listed under engines but not kept would be ADDED as a new engine with no module — so every
    // entry is a kept one, switched on (the onion engines are simply not loaded any more).
    assert.deepEqual(yml.engines.map((e) => e.name), kept);
    assert.ok(yml.engines.every((e) => e.disabled === false));
    // The stock settings mark Swisscows inactive, and SearXNG never loads an inactive engine, kept or not
    // (a scratch boot of the pinned SearXNG, 2026-10-06: without this line it was missing from /config).
    assert.equal(yml.engines.find((e) => e.name === 'swisscows').inactive, false);
    assert.equal(yml.engines.find((e) => e.name === 'duckduckgo web').timeout, 4.0);
    assert.deepEqual([yml.search.safe_search, yml.search.default_lang], [1, 'auto']);
    assert.deepEqual(yml.search.suspended_times, { SearxEngineAccessDenied: 600, SearxEngineTooManyRequests: 600, SearxEngineCaptcha: 3600 });
    assert.deepEqual(yml.outgoing, { request_timeout: 3.0, max_request_timeout: 5.0, retries: 0 });
});

test('searxng settings: a generated v3 file (or older) is upgraded to v4 with its secret; a hand-written one is left alone', () => {
    const { writeSettingsIfMissing } = require('../src/searxng');
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'lol-searxng-'));
    try {
        const file = path.join(dir, 'settings.yml');
        const secret = 'b'.repeat(64);
        fs.writeFileSync(file, `# Generated by \`lol up\` (lol-settings v2) — delete this file to regenerate (new secret).\nuse_default_settings: true\nserver:\n  secret_key: "${secret}"\n`);
        writeSettingsIfMissing(file);
        assert.match(fs.readFileSync(file, 'utf8'), /lol-settings v4/, 'a v2 file goes straight to v4');
        fs.writeFileSync(file, `# Generated by \`lol up\` (lol-settings v3) — delete this file to regenerate (new secret).\nuse_default_settings:\n  engines:\n    keep_only:\n      - bing\nserver:\n  secret_key: "${secret}"\n`);
        writeSettingsIfMissing(file);
        const up = fs.readFileSync(file, 'utf8');
        assert.match(up, /lol-settings v4/);
        assert.equal(yaml.load(up).server.secret_key, secret, 'the secret survives the upgrade');
        assert.ok(yaml.load(up).use_default_settings.engines.keep_only.includes('swisscows'), 'yesterday\'s v3 file gains Swisscows');
        writeSettingsIfMissing(file);
        assert.equal(fs.readFileSync(file, 'utf8'), up, 'a current file is not rewritten');
        const mine = '# my own settings\nuse_default_settings: true\n';
        fs.writeFileSync(file, mine);
        writeSettingsIfMissing(file);
        assert.equal(fs.readFileSync(file, 'utf8'), mine, 'a hand-written file is the operator\'s');
        fs.rmSync(file);
        writeSettingsIfMissing(file);
        assert.match(yaml.load(fs.readFileSync(file, 'utf8')).server.secret_key, /^[0-9a-f]{64}$/, 'a fresh file gets a fresh secret');
    } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});

test('snapshot advertises searxngUrl only when enabled AND healthy', () => {
    const c = defaultConfig();
    c.websearch.enabled = true;
    const up = buildSnapshot(c, { proxyUp: true, hostsUp: 1, searxngUp: true });
    assert.ok(up.searxngUrl && up.searxngUrl.endsWith(':8888'), `got ${up.searxngUrl}`);
    const down = buildSnapshot(c, { proxyUp: true, hostsUp: 1, searxngUp: false });
    assert.equal(down.searxngUrl, null, 'unhealthy → not advertised');
    c.websearch.enabled = false;
    const off = buildSnapshot(c, { proxyUp: true, hostsUp: 1, searxngUp: true });
    assert.equal(off.searxngUrl, null, 'disabled → not advertised');
});

test('tts config defaults: off, port 8880, voice af_heart, model kokoro', () => {
    const c = defaultConfig();
    assert.equal(c.tts.enabled, false);
    assert.equal(c.tts.port, 8880);
    assert.equal(c.tts.voice, 'af_heart');
    assert.equal(c.tts.model, 'kokoro');
});

test('snapshot advertises ttsUrl/voice/model only when enabled AND healthy', () => {
    const c = defaultConfig();
    c.tts.enabled = true;
    const up = buildSnapshot(c, { proxyUp: true, hostsUp: 1, ttsUp: true });
    assert.ok(up.ttsUrl && up.ttsUrl.endsWith(':8880/v1'), `got ${up.ttsUrl}`);   // /v1 for OWUI base URL
    assert.equal(up.ttsVoice, 'af_heart');
    assert.equal(up.ttsModel, 'kokoro');
    const down = buildSnapshot(c, { proxyUp: true, hostsUp: 1, ttsUp: false });
    assert.equal(down.ttsUrl, null, 'unhealthy → not advertised');
    assert.equal(down.ttsVoice, null);
    c.tts.enabled = false;
    assert.equal(buildSnapshot(c, { proxyUp: true, hostsUp: 1, ttsUp: true }).ttsUrl, null, 'disabled → not advertised');
});

// ---- ocr (document extraction) ---------------------------------------------
const { resolveOcrModel } = require('../src/commands/up');
const { depsSignature } = require('../src/extract');

test('ocr config defaults: ON, port 8890, markdown/auto, preprocess+docling off', () => {
    const c = defaultConfig();
    assert.equal(c.ocr.enabled, true);    // ON by default (owner call 2026-07-05) — document upload is a core workshop flow
    assert.equal(c.ocr.port, 8890);
    assert.equal(c.ocr.format, 'markdown');
    assert.equal(c.ocr.pdfEngine, 'auto');
    assert.equal(c.ocr.preprocess, false);
    assert.equal(c.ocr.docling, false);
    assert.equal(c.ocr.model, undefined); // omitted → auto-picked from served vision model
});

test('ocr rejects a bad format / pdfEngine (strict enum)', () => {
    assert.equal(ConfigSchema.safeParse({ ocr: { format: 'yaml' } }).success, false);
    assert.equal(ConfigSchema.safeParse({ ocr: { pdfEngine: 'ocr' } }).success, false);
});

test('snapshot advertises extract{url,key} only when enabled AND healthy AND keyed', () => {
    const c = defaultConfig();
    c.ocr.enabled = true;
    const up = buildSnapshot(c, { proxyUp: true, hostsUp: 1, extractUp: true, extractKey: 'k123' });
    assert.ok(up.extract && up.extract.url.endsWith(':8890'), `got ${JSON.stringify(up.extract)}`);
    assert.equal(up.extract.key, 'k123');
    assert.ok(!up.extract.url.endsWith('/process'), 'url is the loader BASE — OWUI appends /process');
    const down = buildSnapshot(c, { proxyUp: true, hostsUp: 1, extractUp: false, extractKey: 'k123' });
    assert.equal(down.extract, null, 'unhealthy → not advertised');
    const noKey = buildSnapshot(c, { proxyUp: true, hostsUp: 1, extractUp: true });
    assert.equal(noKey.extract, null, 'no key → not advertised (OWUI loader mandates a key)');
    c.ocr.enabled = false;
    assert.equal(buildSnapshot(c, { proxyUp: true, hostsUp: 1, extractUp: true, extractKey: 'k' }).extract, null, 'disabled → not advertised');
});

test('resolveOcrModel: explicit model wins; else the served default vision model', () => {
    const c = defaultConfig();
    c.ocr.model = 'llama3.2-vision:11b';
    assert.equal(resolveOcrModel(c), 'llama3.2-vision:11b', 'explicit wins');
    delete c.ocr.model;
    c.models = [{ id: 'gemma4:12b', default: true }];
    assert.equal(resolveOcrModel(c), 'gemma4:12b', 'default is vision-capable → used');
    // A text-only default + a vision second → OCR uses the vision one (real Ollama tag).
    c.models = [{ id: 'qwen3:8b', default: true }, { id: 'llava:13b' }];
    assert.equal(resolveOcrModel(c), 'llava:13b');
    // Alias mode: OCR needs the underlying Ollama tag, not the alias clients see.
    c.models = [{ id: 'gemma4:12b', default: true, alias: 'assistant' }];
    assert.equal(resolveOcrModel(c), 'gemma4:12b', 'underlying tag, not the alias');
});

test('extract depsSignature flips with the docling flag (forces reinstall)', () => {
    const off = depsSignature({ ocr: { docling: false } });
    const on = depsSignature({ ocr: { docling: true } });
    assert.notEqual(off, on, 'toggling docling must invalidate the install marker');
});

// ---- admin control API (selfServer) ----------------------------------------
const { startSelfServer } = require('../src/selfServer');

test('admin config default: token null', () => {
    assert.equal(defaultConfig().admin.token, null);
});

test('config rejects unknown admin keys (strict)', () => {
    assert.equal(ConfigSchema.safeParse({ admin: { bogus: 1 } }).success, false);
});

test('selfServer: /lol/self open; admin routes gated by the bearer token', async () => {
    const snap = { v: 1, name: 'T', models: [] };
    const calls = [];
    const control = {
        getAdminState: async () => ({ name: 'T', models: [{ id: 'a', served: true }] }),
        startModel: async (id) => { calls.push(['start', id]); return { ok: true, servedModels: ['a', id] }; },
        stopModel: async (id) => { calls.push(['stop', id]); return { ok: true, servedModels: [] }; },
        setDefaultModel: async (id) => { calls.push(['default', id]); return { ok: true, defaultModel: id }; },
        setContextLength: async (n) => { calls.push(['context', n]); return { ok: true, contextLength: n }; },
        setPlugin: async (id, on) => { calls.push(['plugin', id, on]); return { ok: true, enabled: on }; },
        recommendClientPlugin: (id, on) => { calls.push(['recommend', id, on]); return { ok: true }; },
    };
    const server = startSelfServer({ httpPort: 0, getSnapshot: () => snap, host: '127.0.0.1', control, adminToken: 'secret' });
    await new Promise((r) => { if (server.listening) r(); else server.once('listening', r); });
    const base = `http://127.0.0.1:${server.address().port}`;
    const H = { authorization: 'Bearer secret' };
    try {
        assert.equal((await fetch(`${base}/lol/self`)).status, 200, '/lol/self open');
        assert.equal((await fetch(`${base}/lol/admin`)).status, 200, 'admin page open');
        assert.equal((await fetch(`${base}/lol/admin/state`)).status, 401, 'state needs a token');
        let t0 = Date.now();
        assert.equal((await fetch(`${base}/lol/admin/state`, { headers: { authorization: 'Bearer nope' } })).status, 401, 'wrong token → 401');
        assert.ok(Date.now() - t0 >= 350, `a wrong admin token waits before its 401 (${Date.now() - t0} ms)`);
        t0 = Date.now();
        const st = await fetch(`${base}/lol/admin/state`, { headers: H });
        assert.ok(Date.now() - t0 < 350, `the right token is not delayed (${Date.now() - t0} ms)`);
        assert.equal(st.status, 200);
        assert.equal((await st.json()).models[0].id, 'a');
        // a mutation without the token must NOT reach control
        assert.equal((await fetch(`${base}/lol/admin/model/start`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{"id":"x"}' })).status, 401);
        assert.deepEqual(calls, [], 'unauthorized POST never called control');
        const r = await fetch(`${base}/lol/admin/model/start`, { method: 'POST', headers: { ...H, 'content-type': 'application/json' }, body: '{"id":"x"}' });
        assert.equal(r.status, 200);
        assert.deepEqual((await r.json()).servedModels, ['a', 'x']);
        assert.deepEqual(calls, [['start', 'x']], 'authorized POST reached control.startModel');
        // plugin toggle + recommend routes: token-gated, and route to the right control fn
        assert.equal((await fetch(`${base}/lol/admin/plugin/ocr/enable`, { method: 'POST' })).status, 401, 'plugin toggle needs a token');
        assert.equal((await (await fetch(`${base}/lol/admin/plugin/ocr/enable`, { method: 'POST', headers: H })).json()).enabled, true);
        assert.equal((await (await fetch(`${base}/lol/admin/plugin/websearch/disable`, { method: 'POST', headers: H })).json()).enabled, false);
        const rc = await fetch(`${base}/lol/admin/plugin/recommend`, { method: 'POST', headers: { ...H, 'content-type': 'application/json' }, body: '{"id":"blender","on":true}' });
        assert.equal(rc.status, 200);
        // default-model + context routes: token-gated, route to the right control fn
        assert.equal((await fetch(`${base}/lol/admin/model/default`, { method: 'POST', body: '{"id":"a"}' })).status, 401, 'default needs a token');
        assert.equal((await (await fetch(`${base}/lol/admin/model/default`, { method: 'POST', headers: { ...H, 'content-type': 'application/json' }, body: '{"id":"a"}' })).json()).defaultModel, 'a');
        assert.equal((await fetch(`${base}/lol/admin/context`, { method: 'POST', body: '{"tokens":32768}' })).status, 401, 'context needs a token');
        assert.equal((await (await fetch(`${base}/lol/admin/context`, { method: 'POST', headers: { ...H, 'content-type': 'application/json' }, body: '{"tokens":32768}' })).json()).contextLength, 32768);
        assert.deepEqual(calls.slice(1), [['plugin', 'ocr', true], ['plugin', 'websearch', false], ['recommend', 'blender', true], ['default', 'a'], ['context', 32768]]);
    } finally {
        server.close();
    }
});

test('selfServer: /lol/client-ping is open, forwards body + remote ip; bad json → 400', async () => {
    const pings = [];
    const server = startSelfServer({
        httpPort: 0, getSnapshot: () => ({}), host: '127.0.0.1',
        control: {}, adminToken: 'secret',
        onClientPing: (body, ip) => { pings.push({ body, ip }); return { ok: true }; },
    });
    await new Promise((r) => { if (server.listening) r(); else server.once('listening', r); });
    const base = `http://127.0.0.1:${server.address().port}`;
    try {
        // Open route — a desktop client has no admin token.
        const r = await fetch(`${base}/lol/client-ping`, {
            method: 'POST', headers: { 'content-type': 'application/json' },
            body: JSON.stringify({ id: 'c1', name: 'desk-01', platform: 'win32', version: '0.1.23', idleSec: 12 }),
        });
        assert.equal(r.status, 200, 'ping is open (no token)');
        assert.equal((await r.json()).ok, true);
        assert.equal(pings.length, 1);
        assert.equal(pings[0].body.id, 'c1');
        assert.equal(pings[0].body.idleSec, 12);
        assert.ok(pings[0].ip.includes('127.0.0.1'), `remote ip captured (got ${pings[0].ip})`);
        // Malformed JSON → 400, handler never called.
        const bad = await fetch(`${base}/lol/client-ping`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{nope' });
        assert.equal(bad.status, 400);
        assert.equal(pings.length, 1, 'bad json never reaches onClientPing');
        // A web page elsewhere can post text/plain with no preflight (review 2026-11-19 L4: fake ids made a farm look
        // full to the laptops choosing one); the client has always sent application/json (since 2026-07-05).
        for (const type of ['text/plain', null]) {
            const plain = await fetch(`${base}/lol/client-ping`, { method: 'POST', ...(type ? { headers: { 'content-type': type } } : {}),
                body: JSON.stringify({ id: 'x1', name: 'fake' }) });
            assert.equal(plain.status, 415, `${type || 'no type'} is refused`);
        }
        assert.equal(pings.length, 1, 'a ping that is not JSON never reaches onClientPing');
    } finally {
        server.close();
    }
});

// Review 2026-12-21 H1: `lol up` has no net under its servers, so what a request handler threw ended the farm's
// process. One ping did it, open to the LAN: `{"id":{"toString":1}}` (String() cannot make it into text).
test('no request ends the farm: a handler that throws answers 500 and the server goes on; a ping holds only text and numbers', async () => {
    const http = require('http');
    let unhandled = 0;
    const onUnhandled = () => { unhandled++; };
    process.on('unhandledRejection', onUnhandled);
    // 1. The real ping handler, cut from up.js (it lives inside `up`): what a device sends never makes it throw.
    const src = fs.readFileSync(path.join(__dirname, '..', 'src', 'commands', 'up.js'), 'utf8');
    const a = src.indexOf('    const clients = new Map();');
    const b = src.indexOf('    // Plugin keys are tied to the farm password', a);
    assert.ok(a > 0 && b > a, 'up.js: the ping handler is where this test cuts it');
    const onClientPing = new Function('liveHealth', `${src.slice(a, b)}\n return onClientPing;`)({});
    assert.deepEqual(onClientPing({ id: { toString: 1 } }, '10.0.0.5'), { ok: false }, 'an id that is not a text is no client');
    assert.deepEqual(onClientPing({ id: 'c1', name: { toString: 1 }, platform: ['x'], version: { valueOf: 1 } }, '10.0.0.5'), { ok: true });
    assert.deepEqual(onClientPing({ id: 7, name: 'desk' }, { toString: 1 }), { ok: true }, 'a number is a text');
    for (const junk of [null, 5, 'x', [], [{ id: { toString: 1 } }]]) assert.equal(onClientPing(junk, '').ok, false);
    // 2. The panel's server: a handler that throws all the same answers 500, and the next request is served.
    const server = startSelfServer({ httpPort: 0, getSnapshot: () => ({}), host: '127.0.0.1',
        onClientPing: (body) => { if (body.boom) throw new TypeError('Cannot convert object to primitive value'); return { ok: true }; } });
    await new Promise((r) => { if (server.listening) r(); else server.once('listening', r); });
    const base = `http://127.0.0.1:${server.address().port}`;
    const ping = (body) => fetch(`${base}/lol/client-ping`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body), signal: AbortSignal.timeout(3000) });
    // 3. The seat gate: the same, with a seat counter that throws.
    const upstream = http.createServer((req, res) => { req.resume(); res.writeHead(200, { 'content-type': 'application/json' }); res.end('{}'); });
    await new Promise((r) => upstream.listen(0, '127.0.0.1', r));
    let boom = true;
    const real = seatsMod.createSeats({ capacity: () => 2, idleReleaseSec: () => 900 });
    const gate = await seatsMod.startSeatGate({ host: '127.0.0.1', port: 0, upstreamPort: upstream.address().port, idleReleaseSec: () => 900,
        seats: { ...real, admit: (ip) => { if (boom) throw new Error('boom'); return real.admit(ip); } } });
    const chat = () => fetch(`http://127.0.0.1:${gate.address().port}/v1/chat/completions`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{}', signal: AbortSignal.timeout(3000) });
    try {
        const bad = await ping({ boom: 1 });
        assert.equal(bad.status, 500, 'the caller is told, in place of a connection cut by a dead farm');
        assert.deepEqual(await bad.json(), { error: 'internal error' });
        assert.equal((await ping({ id: 'c1' })).status, 200, 'and the next ping is served');
        const g = await chat();
        assert.equal(g.status, 500);
        assert.equal((await g.json()).error.code, 'lol_internal');
        boom = false;
        assert.equal((await chat()).status, 200, 'and the next chat is served');
        await new Promise((r) => setTimeout(r, 20));
        assert.equal(unhandled, 0, 'nothing a request threw reached the process');
    } finally {
        process.removeListener('unhandledRejection', onUnhandled);
        server.close(); gate.close(); upstream.close();
    }
});

// 2026-12-29: one of 32 people at once got a 502, "The model server is not answering", from a server that was answering.
// Node's agent keeps an idle connection 5 s, uvicorn (LiteLLM) closes one after 5 s: a chat sent on a kept connection as
// the other end closes it is reset before any answer. This upstream loses that race every time.
test('the seat gate never sends a chat on a connection LiteLLM may be closing: each request has its own', async () => {
    const net = require('net');
    const sockets = new Set(); let onKept = 0;
    const upstream = net.createServer((s) => {
        let served = 0; sockets.add(s);
        s.on('error', () => {});
        s.on('data', () => {
            if (served++) { onKept++; s.destroy(); return; }
            s.write('HTTP/1.1 200 OK\r\ncontent-type: application/json\r\ncontent-length: 2\r\n\r\n{}');
        });
    });
    await new Promise((r) => upstream.listen(0, '127.0.0.1', r));
    const seats = seatsMod.createSeats({ capacity: () => 2, idleReleaseSec: () => 900 });
    const gate = await seatsMod.startSeatGate({ host: '127.0.0.1', port: 0, upstreamPort: upstream.address().port, seats, idleReleaseSec: () => 900 });
    try {
        for (let k = 1; k <= 3; k++) {
            const r = await fetch(`http://127.0.0.1:${gate.address().port}/v1/chat/completions`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{}', signal: AbortSignal.timeout(3000) });
            assert.equal(r.status, 200, `chat ${k}: ${(await r.text()).slice(0, 120)}`);
            await new Promise((ok) => setTimeout(ok, 20));
        }
        assert.equal(onKept, 0, 'no request on a connection already used');
    } finally {
        gate.close(); for (const s of sockets) s.destroy(); upstream.close();
    }
});

test('no request ends the farm: the seat gate answers 500 when its own first step throws, and the next request is served (review 2026-12-21 H1)', async () => {
    // The test above throws from the seat counter, which the gate reaches after the body is read, where an inner path
    // answers. This throws from the password, which the gate reads first and at once: only its own catch answers that
    // (night n° 48: the suite passed with that catch removed). Without it the throw would end the process.
    const http = require('http');
    let uncaught = 0;
    const onUncaught = () => { uncaught++; };
    process.on('uncaughtException', onUncaught);
    const upstream = http.createServer((req, res) => { req.resume(); res.writeHead(200, { 'content-type': 'application/json' }); res.end('{}'); });
    await new Promise((r) => upstream.listen(0, '127.0.0.1', r));
    let boom = true;
    const gate = await seatsMod.startSeatGate({ host: '127.0.0.1', port: 0, upstreamPort: upstream.address().port, idleReleaseSec: () => 900,
        seats: seatsMod.createSeats({ capacity: () => 2, idleReleaseSec: () => 900 }),
        password: () => { if (boom) throw new Error('boom'); return null; } });
    const list = () => fetch(`http://127.0.0.1:${gate.address().port}/v1/models`, { signal: AbortSignal.timeout(3000) });
    try {
        const bad = await list().catch((e) => ({ status: `no answer (${e.name})` }));
        assert.equal(bad.status, 500, 'the caller is told, in place of a connection cut by a dead farm');
        assert.equal((await bad.json()).error.code, 'lol_internal');
        boom = false;
        assert.equal((await list()).status, 200, 'and the next request is served');
        assert.equal(uncaught, 0, 'nothing a request threw reached the process');
    } finally {
        process.removeListener('uncaughtException', onUncaught);
        gate.close(); upstream.close();
    }
});

test('snapshot usage.clients mirrors clientsConnected (null on older farms)', () => {
    const c = defaultConfig();
    assert.equal(buildSnapshot(c, { proxyUp: true, clientsConnected: 3 }).usage.clients, 3);
    assert.equal(buildSnapshot(c, { proxyUp: true }).usage.clients, null, 'absent → null (old-farm shape)');
});

// ---- plugin registry -------------------------------------------------------
const { makeServices, pluginsSummary, FarmService } = require('../src/plugins/registry');

test('registry: speech to text counts as installed on the CPU too, for the presets\' dry run (review 2026-11-05)', () => {
    // It read stt.ready(), GPU-only: every CPU farm was told "a first start installs it", installed or not.
    const sttM = require('../src/stt');
    const desc = require('../src/plugins/registry').DESCRIPTORS.find((d) => d.id === 'stt');
    const was = { installed: sttM.installed, modelOnDisk: sttM.modelOnDisk };
    const seen = [];
    try {
        sttM.installed = (device) => { seen.push(device); return true; };
        sttM.modelOnDisk = (model) => { seen.push(model); return true; };
        const cpu = { stt: { device: 'cpu', model: 'small' } };
        assert.equal(sttM.ready(cpu), false, 'ready() is the GPU start');
        assert.equal(desc.installed(cpu), true);
        assert.deepEqual(seen, ['cpu', 'small'], 'its own venv and model');
        sttM.modelOnDisk = () => false;
        assert.equal(desc.installed(cpu), false, 'the model still to download');
    } finally { Object.assign(sttM, was); }
});

test('registry: nine farm services, config-gated (websearch+ocr on, tts+classify+stt+svg+bus+comfyq off, document search automatic)', () => {
    const c = defaultConfig();
    const svcs = makeServices();
    assert.deepEqual(svcs.map((s) => s.id), ['websearch', 'tts', 'ocr', 'bus', 'comfyq', 'embed', 'classify', 'stt', 'svg']);
    assert.equal(svcs.find((s) => s.id === 'svg').enabled(c), false, 'the SVG tracer off by default (~10 GB of the GPU)');
    assert.equal(c.embed.enabled, 'auto', 'document search: automatic until the boot looks at the GPU');
    assert.equal(svcs.find((s) => s.id === 'embed').enabled(c), false, 'automatic is not on until resolved');
    assert.equal(svcs.find((s) => s.id === 'bus').enabled(c), false, 'the message bus is off by default (three more LAN ports)');
    assert.equal(svcs.find((s) => s.id === 'stt').enabled(c), false, 'speech to text off by default (plan v2: CPU first)');
    assert.equal(svcs.find((s) => s.id === 'classify').enabled(c), false, 'Classify off by default (plan v2: CPU contention first)');
    assert.equal(svcs.find((s) => s.id === 'websearch').enabled(c), true);
    assert.equal(svcs.find((s) => s.id === 'tts').enabled(c), false);
    assert.equal(svcs.find((s) => s.id === 'ocr').enabled(c), true, 'OCR on by default (owner call)');
    const sum = pluginsSummary(svcs, c);
    assert.equal(sum.websearch.enabled, true);
    assert.equal(sum.websearch.healthy, false, 'not started → not healthy');
    assert.equal(sum.websearch.runsOn, 'farm');
});

test('FarmService: start→up, probe reflects alive, child-exit fires onDown', async () => {
    const { EventEmitter } = require('events');
    const child = Object.assign(new EventEmitter(), { stdout: new EventEmitter(), stderr: new EventEmitter(), pid: 2000000001 });
    let aliveVal = true;
    const desc = {
        id: 'x', label: 'X', logPrefix: 'x', configKey: 'websearch', healthKey: 'searxngUp', runsOn: 'farm',
        enabled: () => true, port: () => 9,
        ensure: async () => true, spawn: () => child,
        waitReady: async () => ({ ok: true, level: 'ok', message: 'up' }),
        alive: async () => aliveVal,
    };
    const log = { step() {}, ok() {}, warn() {}, err() {}, childPrefix: () => () => {} };
    const svc = new FarmService(desc);
    const res = await svc.start(defaultConfig(), { log });
    assert.equal(res.ok, true);
    assert.equal(svc.up, true);
    assert.equal(svc.pid, 2000000001);
    assert.equal(await svc.probe(defaultConfig()), true, 'alive → up');
    aliveVal = false;
    assert.equal(await svc.probe(defaultConfig()), false, 'not answering → not up');
    aliveVal = true; svc.up = true; svc.wasUp = true;   // re-up for the exit test
    let downFired = false;
    svc.onDown = () => { downFired = true; };
    child.emit('exit', 0);
    assert.equal(svc.up, false, 'child exit clears up');
    assert.equal(svc.pid, null, 'child cleared');
    assert.equal(downFired, true, 'onDown fired on a running child exit');
});

test('recommendedClientPlugins default is empty; snapshot advertises plugins + recommendations', () => {
    assert.deepEqual(defaultConfig().recommendedClientPlugins, []);
    const c = defaultConfig();
    c.recommendedClientPlugins = ['blender'];
    const s = buildSnapshot(c, { proxyUp: true, hostsUp: 1, plugins: { websearch: { enabled: true, healthy: true } } });
    assert.deepEqual(s.recommendedClientPlugins, ['blender']);
    assert.equal(s.plugins.websearch.healthy, true);
    const s2 = buildSnapshot(defaultConfig(), { proxyUp: true, hostsUp: 1 });
    assert.deepEqual(s2.plugins, {}, 'no plugins → empty map');
    assert.deepEqual(s2.recommendedClientPlugins, []);
});

// ---- systemInfo ------------------------------------------------------------
const { detectHardware, gpuLiveStats } = require('../src/systemInfo');

test('detectHardware reports RAM + CPU cores (GPU may be Unknown without nvidia-smi)', async () => {
    const hw = await detectHardware();
    assert.ok(hw.ramGb > 0, 'ramGb > 0');
    assert.ok(hw.cpuCores > 0, 'cpuCores > 0');
    assert.equal(typeof hw.gpu, 'string');
});

test('gpuLiveStats returns the expected shape (nulls if no nvidia-smi)', async () => {
    const g = await gpuLiveStats();
    for (const k of ['gpuUtil', 'vramUsedGb', 'vramTotalGb']) assert.ok(k in g, k);
});

// ---- net -------------------------------------------------------------------
const { broadcastAddr } = require('../src/net');

test('broadcastAddr honors the netmask (/23 → .17.255)', () => {
    assert.equal(broadcastAddr('10.10.16.58', '255.255.254.0'), '10.10.17.255');
    assert.equal(broadcastAddr('192.168.1.20', '255.255.255.0'), '192.168.1.255');
});

// WSL_PORTS_PLAN: the panel's port held from the start of `lol up`, so a WSL VM the boot starts reserves its block
// around it; reproduced 2026-11-27 (a cold boot 1 s after `lol up` took 37795–41890: the panel on 41000 EADDRINUSE).
test('holdPort keeps a port, resets each connection at once, and hands the port over at once (WSL_PORTS_PLAN)', async () => {
    const net = require('net');
    const { holdPort, answers } = require('../src/net');
    const port = await new Promise((r) => { const s = net.createServer().listen(0, '127.0.0.1', () => { const p = s.address().port; s.close(() => r(p)); }); });
    const open = [];   // closed whatever happens, so a failure does not keep the suite alive
    const bind = () => new Promise((r) => { const s = net.createServer(); s.once('error', (e) => r({ code: e.code })); s.listen(port, '127.0.0.1', () => { open.push(s); r({ s }); }); });
    const h = await holdPort(port, '127.0.0.1');
    try {
        assert.ok(h.ok, 'held');
        assert.equal((await bind()).code, 'EADDRINUSE', 'nothing else binds it while it is held');
        for (let i = 0; i < 3; i++) {
            const end = await new Promise((r) => {
                const c = net.connect(port, '127.0.0.1');
                c.setTimeout(2000, () => { c.destroy(); r('timeout'); });
                c.on('error', (e) => r(e.code)); c.on('close', () => r('closed'));
            });
            assert.notEqual(end, 'timeout', `a connection to the hold ends at once (${end})`);
        }
        await h.release();
        const real = await bind();
        assert.ok(real.s, `the real server listens at once after the release, connections reset before it (${real.code || 'ok'})`);
        assert.equal(await answers(port, '127.0.0.1'), true, 'answers: a program listens');
        const h2 = await holdPort(port, '127.0.0.1');
        assert.ok(!h2.ok && h2.code === 'EADDRINUSE', `a port in use is not held, with its code (${h2.code})`);
        await h2.release();
        await new Promise((r) => real.s.close(r));
        assert.equal(await answers(port, '0.0.0.0'), false, 'answers: nothing listens (a wildcard host is probed on loopback)');
    } finally {
        await h.release();
        for (const s of open) { try { s.close(); } catch { /* closed */ } }
    }
    // The hold never keeps a process alive: a `lol up` that returns early still exits.
    const { spawnSync } = require('child_process');
    const r = spawnSync(process.execPath, ['-e', `require(${JSON.stringify(path.join(__dirname, '..', 'src', 'net'))}).holdPort(0, '127.0.0.1').then((h) => console.log(h.ok))`], { timeout: 5000, encoding: 'utf8' });
    assert.equal(r.status, 0, `the process exits by itself (${r.error ? r.error.code : 'exit ' + r.status})`);
    assert.equal(r.stdout.trim(), 'true');
});

test('lol <command> --help shows the help and runs nothing (bench --help ran a real bench, 2026-12-06)', () => {
    const { spawnSync } = require('child_process');
    // Port 9 answers nothing: a bench that ran anyway would say so instead of the help.
    for (const flag of ['--help', '-h']) {
        const r = spawnSync(process.execPath, [path.join(__dirname, '..', 'bin', 'lol.js'), 'bench', '--url', 'http://127.0.0.1:9', '--users', '1', flag],
            { timeout: 20000, encoding: 'utf8', env: { ...process.env, NO_COLOR: '1' } });
        const out = (r.stdout || '') + (r.stderr || '');
        assert.equal(r.status, 0, `bench ${flag} exits 0 (${r.error ? r.error.code : 'exit ' + r.status}): ${out.slice(0, 300)}`);
        assert.match(out, /the LlmOnLan farm CLI/, `bench ${flag} prints the help`);
        assert.doesNotMatch(out, /first token|Summary|ECONNREFUSED|NO SEAT/, `bench ${flag} sends no request`);
    }
});

test('lol up holds the panel\'s port before any WSL call and lets the panel take it with no wait between (WSL_PORTS_PLAN)', () => {
    const up = fs.readFileSync(path.join(__dirname, '..', 'src', 'commands', 'up.js'), 'utf8');
    const run = up.slice(up.indexOf('async function run(args)'));
    const hold = run.indexOf('await holdPort(config.beacon.httpPort, config.proxy.host)');
    assert.ok(hold > 0, 'the hold is in run()');
    assert.ok(hold > run.indexOf('Farm already running'), 'after the double-start check (a running farm holds its own port)');
    for (const first of ['detectHardware()', 'vllmMod.status(', 'vllmMod.probe(', 'vllmMod.stop(', 'discoverPeers(']) {
        assert.ok(run.indexOf(first) > hold, `the hold comes before the first ${first}`);
    }
    const rel = run.indexOf('await panelHold.release();');
    const self = run.indexOf('startSelfServer(');
    assert.ok(rel > hold && rel < self, 'released just before the panel starts');
    assert.ok(!run.slice(rel + 'await panelHold.release();'.length, self).includes('await '), 'no wait between the release and the listen');
    assert.ok(run.includes('WSL holds a block of ports while it runs') && !/wsl --shutdown/.test(run.slice(hold, rel)), 'a refused hold names WSL, with a cure an operator can follow (no command)');
});

// ---- preinstall: installed but NOT served ----------------------------------
// The invariant: a client must never be able to change what the farm is running.
// Anything in `models` is a LiteLLM deployment and is advertised, so a client can
// select it — and on a single-GPU box that EVICTS whatever was loaded. Heavy models
// therefore live in `preinstall`: on disk, startable by the farm admin, invisible to
// clients until the admin serves them.
test('preinstall models are pulled but never served or advertised', () => {
    const c = defaultConfig();
    assert.ok(c.preinstall.length >= 1, 'a heavy model is preinstalled by default');
    const hidden = c.preinstall[0];

    const deployed = buildLitellmConfig(c).model_list.map((d) => d.model_name);
    assert.ok(!deployed.includes(hidden.id), 'no LiteLLM deployment for a preinstalled model');
    assert.ok(!deployed.includes(hidden.alias), 'not reachable via its alias either');

    const snap = buildSnapshot(c, { proxyUp: true, hostsUp: 1, hostsTotal: 1 });
    const advertised = snap.models.flatMap((m) => [m.id, m.underlying]);
    assert.ok(!advertised.includes(hidden.id), 'absent from the discovery snapshot');
});

test('the default farm serves exactly one model', () => {
    // One GPU, one served model: a second entry here is a second thing any client
    // could load, which is the farm admin's decision to make explicitly.
    const c = defaultConfig();
    assert.equal(c.models.length, 1);
    assert.equal(c.models[0].id, 'gemma4:26b', 'the measured pick for 24 GB and above (owner 2026-11-10)');
    assert.equal(c.models[0].default, true);
    assert.ok(!servedEntries(c).some((e) => e.underlying === 'gemma4:12b'), 'the preinstalled reader is never served');
});

test('a preinstalled model keeps its alias when the admin starts it', () => {
    // startModel() merges the preinstall definition rather than pushing a bare { id },
    // so a chat binds to the stable role name and survives a later re-quantisation.
    const c = defaultConfig();
    const hidden = { id: 'qwen3.8-27b-iq2xxs', source: 'hf.co/unsloth/Qwen3.8-27B-GGUF:UD-IQ2_XXS', alias: 'reasoning' };
    const started = Object.assign({}, c);
    started.models = c.models.concat([{ ...hidden }]);
    const names = servedEntries(started).map((e) => e.servedName);
    assert.ok(names.includes('reasoning'), 'served under its alias, not the quant-specific id');
    assert.ok(!names.includes(hidden.id), 'the raw derived id is not what clients bind to');
});

test('the preinstalled model is the one that reads scanned pages beside vLLM (2026-11-10)', () => {
    // A farm that turns vLLM on later still reads documents: up.js OCR_BESIDE uses gemma4:12b only when it is on
    // disk, and `preinstall` is what downloads it (it replaced the Qwen3.8 IQ2_XXS staged for 12 GB cards).
    const c = defaultConfig();
    assert.deepEqual(c.preinstall.map((m) => m.id), ['gemma4:12b']);
    const up = fs.readFileSync(path.join(__dirname, '..', 'src', 'commands', 'up.js'), 'utf8');
    assert.ok(up.includes("const OCR_BESIDE = 'gemma4:12b';"), 'the same model');
});

test('draft modules cache to a stable, gitignored path', () => {
    // Stable so a second install is a no-op rather than a re-download. Compared via
    // path parts rather than a regex so it holds on both Windows and POSIX.
    const path = require('path');
    const url = 'https://example.com/x/MTP/mtp-Qwen3.8-27B-Q4_0.gguf';
    assert.equal(ollama.draftPathFor(url), ollama.draftPathFor(url), 'deterministic');
    assert.equal(path.basename(ollama.draftPathFor(url)), 'mtp-Qwen3.8-27B-Q4_0.gguf');
    assert.equal(path.basename(path.dirname(ollama.draftPathFor(url))), '.models');
});

// ---- llama.cpp backend ------------------------------------------------------
const llamacpp = require('../src/llamacpp');

test('gemma4:26b on Ollama is the DEFAULT engine in this build', () => {
    // Owner decisions: Ollama is the default engine (2026-08-27; llama.cpp one panel click away), and its model is
    // Gemma 4 26B for GPUs of 24 GB and above (2026-11-10): documents, pictures, a little code, measured.
    const c = defaultConfig();
    assert.equal(c.llamacpp.enabled, false, 'llama.cpp is opt-in now');
    assert.equal(c.models[0].id, 'gemma4:26b');
    assert.equal(c.ollama.contextLength, 'auto', 'context is probed per box');
    const deployed = buildLitellmConfig(c).model_list;
    assert.equal(deployed.length, 1, 'one engine at a time — the Ollama deployment');
    assert.ok(deployed[0].litellm_params.model.startsWith('ollama'), 'served by Ollama');
    assert.ok(deployed[0].model_info && deployed[0].model_info.supports_vision,
        'gemma4 is vision-native — images work out of the box');
});

test('llamacpp engine: NO local Ollama deployments at all — peers still aggregate', () => {
    const c = defaultConfig();
    c.llamacpp.enabled = true;
    c.models = [{ id: 'gemma4:12b', default: true }, { id: 'qwen2.5-coder:7b' }];
    const doc = buildLitellmConfig(c);
    assert.equal(doc.model_list.length, 1, 'one engine at a time');
    assert.equal(doc.model_list[0].model_name, c.llamacpp.alias);
    assert.ok(doc.model_list[0].litellm_params.model.startsWith('openai/'), 'llama-server speaks OpenAI');
    // A coordinator in llama.cpp mode still fronts its PEERS — exclusivity is
    // about this box's two local engines, not about the fleet.
    const peers = [{ openaiBaseUrl: 'http://10.0.0.9:4000/v1', models: ['assistant'] }];
    const withPeers = buildLitellmConfig(c, peers);
    assert.ok(withPeers.model_list.some((d) => d.litellm_params.api_base === 'http://10.0.0.9:4000/v1'), 'peer deployment present');
});

test('llama-server argv carries the measured recipe', () => {
    const c = defaultConfig();
    const a = llamacpp.argsFor(c, 'M.gguf', 'P.gguf').join(' ');
    // Default quant is UD-IQ2_S, whose MTP head Unsloth STRIPS — draft-mtp on it
    // makes llama-server exit ("model doesn't contain MTP layers"), so the default
    // argv must NOT carry it.
    assert.ok(!a.includes('draft-mtp'), 'mtp stays off for a stripped-head quant');
    assert.match(a, /--cache-type-k q4_0 --cache-type-v q4_0/);
    assert.match(a, /-fa 1/);
    assert.match(a, /--n-gpu-layers 999/);
    assert.match(a, /--mmproj P\.gguf/);
    // MTP stays available as an opt-in for UD-Q2_K_XL-and-above quants.
    c.llamacpp.mtp = true;
    assert.match(llamacpp.argsFor(c, 'M.gguf', null).join(' '), /--spec-type draft-mtp/);
});

test('llamacpp knobs can be turned off individually', () => {
    const c = defaultConfig();
    c.llamacpp.mtp = false;
    c.llamacpp.kvCacheType = 'f16';
    c.llamacpp.flashAttention = false;
    const a = llamacpp.argsFor(c, 'M.gguf', null).join(' ');
    assert.ok(!a.includes('draft-mtp'));
    assert.ok(!a.includes('--cache-type-k'), 'f16 means no KV quantization flags');
    assert.ok(!a.includes('-fa 1'));
    assert.ok(!a.includes('--mmproj'));
});

test('the pinned llama.cpp knows EmbeddingGemma 2 and Flint, stops an abandoned call, fetches the asset names ggml-org publishes, and the Spark build follows it', () => {
    const build = Number(llamacpp.PINNED_BUILD.slice(1));
    // b11454 is the first official build with the 'gemma-embedding2' architecture (PR #30054):
    // b10670 refused the GGUF with "unknown model architecture" (measured 2026-10-08).
    assert.ok(build >= 11454, `${llamacpp.PINNED_BUILD} predates EmbeddingGemma 2`);
    // b11769 carries #29707: a non-streaming call abandoned while someone else streams stops within ~1 s
    // (b11512 ran it to its end, 19.6 s; test/litellm-cancel.js, 2026-10-23: 8 of 8 paths stop).
    assert.ok(build >= 11769, `${llamacpp.PINNED_BUILD} predates the non-streaming cancel fix`);
    // b11803 is the first with Recursive's Flint ('flint', PR #30928), whose chat template needs the
    // template engine's hexadecimal escapes (b11798). The spike measured it on b11836 (docs/spike/RESULTS.md).
    assert.ok(build >= 11803, `${llamacpp.PINNED_BUILD} predates Flint`);
    // The names on ggml-org's release page: since 2026-09-15 its Windows CUDA 13 zips are 13.4 (no 13.3 zip
    // in a build that new), and the runtime zip carries no build number.
    const win = llamacpp.assetsFor('win32', 'x64');
    assert.equal(win.base, `https://github.com/ggml-org/llama.cpp/releases/download/${llamacpp.PINNED_BUILD}`);
    assert.deepEqual(win.files, [`llama-${llamacpp.PINNED_BUILD}-bin-win-cuda-13.5-x64.zip`, 'cudart-llama-bin-win-cuda-13.5-x64.zip']);
    // The Spark's tarball is ours, built from the official source at the same tag: the workflow's pin and
    // file name must be what the farm downloads, or every Spark falls back to Ollama.
    const spark = llamacpp.assetsFor('linux', 'arm64');
    assert.equal(spark.base, `https://github.com/b2renger/LlmOnLan/releases/download/llamacpp-${llamacpp.PINNED_BUILD}`);
    const wf = fs.readFileSync(path.join(__dirname, '..', '..', '.github', 'workflows', 'build-llamacpp-arm64.yml'), 'utf8');
    const wfBuild = (wf.match(/^\s*LLAMACPP_BUILD:\s*(b\d+)/m) || [])[1];
    assert.equal(wfBuild, llamacpp.PINNED_BUILD, 'build-llamacpp-arm64.yml LLAMACPP_BUILD in lockstep with PINNED_BUILD');
    assert.ok(wf.includes('"llama-${LLAMACPP_BUILD}-bin-linux-cuda-arm64.tar.gz"'), 'the workflow uploads the name the farm fetches');
    assert.deepEqual(spark.files, [`llama-${wfBuild}-bin-linux-cuda-arm64.tar.gz`]);
    // LiteLLM's two pins: `lol install` builds the venv with one, the Farm app brings an existing venv to the other on
    // an update. Apart, a fresh farm and an updated one would run different LiteLLMs.
    const pinsIn = (file) => {
        const src = fs.readFileSync(file, 'utf8');
        return ['LITELLM_PIN', 'FASTAPI_PIN'].map((k) => (src.match(new RegExp(`const ${k} = '([^']+)'`)) || [])[1]);
    };
    const cli = pinsIn(path.join(__dirname, '..', 'src', 'commands', 'install.js'));
    assert.ok(cli[0] && cli[1], 'install.js names both pins');
    assert.deepEqual(pinsIn(path.join(__dirname, '..', '..', 'farm-app', 'src', 'main', 'installer.ts')), cli, 'the Farm app\'s LiteLLM and FastAPI pins in lockstep with install.js');
    assert.equal(llamacpp.assetsFor('darwin', 'arm64'), null, 'no prebuilt: llamacpp.binDir or the Ollama fallback');
});


// ---- backend visibility + capacity -----------------------------------------
const { backendInfo, ggufName } = require('../src/snapshot');

test('snapshot advertises WHICH engine serves, and on what weights', () => {
    const c = defaultConfig();
    c.llamacpp.enabled = true;
    const snap = buildSnapshot(c, { clientsConnected: 1 });
    assert.equal(snap.backend.engine, 'llama.cpp');
    assert.equal(snap.backend.alias, c.llamacpp.alias);
    assert.equal(snap.backend.model, 'Qwen3.8-27B-UD-IQ2_S', 'the .gguf basename, not the alias');

    c.llamacpp.enabled = false;
    const oll = buildSnapshot(c, { hostsUp: 1 });
    assert.equal(oll.backend.engine, 'ollama');
    assert.equal(oll.backend.model, c.models[0].id);
});

test('llama.cpp SPLITS its context across slots; Ollama does not', () => {
    const c = defaultConfig();
    c.llamacpp.enabled = true;
    c.llamacpp.contextLength = 16384;
    c.llamacpp.parallel = 2;
    const be = backendInfo(c, {});
    assert.equal(be.slots, 2);
    assert.equal(be.contextPerSlot, 8192, '--ctx-size 16384 --parallel 2 -> n_ctx_slot 8192');

    c.llamacpp.enabled = false;
    c.ollama.numParallel = 2;
    c.ollama.contextLength = 24576;          // pinned
    const o = backendInfo(c, { hostsUp: 3 });
    assert.equal(o.slots, 6, 'numParallel x reachable hosts');
    assert.equal(o.contextPerSlot, 24576, 'every Ollama request keeps the full window');
    assert.equal(o.contextAuto, false);

    // 'auto' (the default) must never leak the string: null until the probe
    // resolves it, then the resolved number — flagged so clients/panel can say so.
    c.ollama.contextLength = 'auto';
    const unresolved = backendInfo(c, { hostsUp: 3 });
    assert.strictEqual(unresolved.contextLength, null);
    assert.strictEqual(unresolved.contextPerSlot, null);
    assert.equal(unresolved.contextAuto, true);
    c.ollama.contextResolved = 65536;
    assert.equal(backendInfo(c, { hostsUp: 3 }).contextPerSlot, 65536);
});

test('capacity is advisory: slots + who is on the box right now', () => {
    const c = defaultConfig();
    c.llamacpp.parallel = 2;
    const snap = buildSnapshot(c, { clientsConnected: 3 });
    assert.equal(snap.capacity.slots, 2);
    assert.equal(snap.capacity.clients, 3, 'over-capacity is reported, never refused');
    assert.equal(snap.capacity.busy, null, 'no engine metrics yet → busy unknown, not 0');
    // A farm with no client-ping support must not invent a client count.
    assert.equal(buildSnapshot(c, {}).capacity.clients, 0);
});

test('ggufName: a link, or the path of a .gguf on this computer (an entry by path, 2026-10-12)', () => {
    assert.equal(ggufName('https://h.co/r/resolve/main/Qwen3.8-27B-UD-IQ2_S.gguf'), 'Qwen3.8-27B-UD-IQ2_S');
    assert.equal(ggufName('/local/path/model.gguf'), 'model');
    assert.equal(ggufName('F:\\LLM models\\Big-Model-00001-of-00003.gguf'), 'Big-Model', 'a Windows path, a split one');
    assert.equal(ggufName(null), 'llama.cpp');
});

// ---- the model library ------------------------------------------------------
test('llamacpp.library ships the measured quants, and the active model is one of them', () => {
    const c = defaultConfig();
    const lib = c.llamacpp.library;
    assert.ok(lib.length >= 3, 'a library to choose from');
    assert.ok(lib.every((e) => e.id && e.label && e.url), 'every entry is selectable + readable');
    assert.ok(lib.some((e) => e.url === c.llamacpp.model), 'the served model appears in the library');
    // The MTP flag is what stops llama-server refusing to boot on a stripped quant.
    const active = lib.find((e) => e.url === c.llamacpp.model);
    assert.equal(active.mtp, false);
    assert.equal(c.llamacpp.mtp, false, 'the default quant has no MTP head, so MTP is off');
    // The NVFP4 entry (measured +45% prefill on Blackwell 2026-09-07) must stay
    // opt-in and must never become the default: it needs a 16 GB+ Blackwell card,
    // while the default has to work on the fleet's 12 GB ones.
    const nv = lib.find((e) => e.id === 'qwen3.8-27b-nvfp4-mtp');
    assert.ok(nv, 'the measured NVFP4 quant is offered');
    assert.notEqual(nv.url, c.llamacpp.model, 'offered, never the default');
    assert.ok(nv.sizeGb > 12, 'sized honestly — it does not fit a 12 GB card');
    assert.match(nv.note, /Blackwell/, 'the hardware caveat is in the text the operator reads');
});

test('a library entry can be added by URL alone (strict schema, sane defaults)', () => {
    const r = ConfigSchema.safeParse({
        llamacpp: { library: [{ id: 'x', label: 'X', url: 'https://h.co/x.gguf' }] },
    });
    assert.equal(r.success, true);
    const e = r.data.llamacpp.library[0];
    assert.equal(e.mmproj, null);
    assert.equal(e.sizeGb, null);
    assert.equal(e.mtp, false, 'unknown quants are assumed MTP-less — the safe direction');
});

// ---- persisting panel changes ----------------------------------------------
const { patchSection, patchConfigFile, readRawConfig } = require('../src/configFile');

test('patchSection edits one section and leaves the rest of the file alone', () => {
    const f = path.join(os.tmpdir(), `lol-cfgtest-${process.pid}.json`);
    fs.writeFileSync(f, JSON.stringify({ name: 'Mine', ollama: { hosts: ['http://a:11434'] }, custom: 42 }));
    try {
        assert.equal(patchSection(f, 'llamacpp', { alias: 'studio' }).ok, true);
        const raw = readRawConfig(f);
        assert.equal(raw.llamacpp.alias, 'studio');
        assert.equal(raw.custom, 42, 'unknown keys survive');
        assert.deepEqual(raw.ollama.hosts, ['http://a:11434'], 'other sections untouched');
        // It must NOT materialize schema defaults into the operator's file — that would
        // freeze today's defaults and opt them out of tomorrow's.
        assert.equal('models' in raw, false);
        assert.equal('parallel' in raw.llamacpp, false);
        // undefined deletes, which is how "back to the farm default" is expressed.
        patchSection(f, 'llamacpp', { alias: undefined });
        assert.equal('alias' in readRawConfig(f).llamacpp, false);
    } finally { fs.unlinkSync(f); }
});

test('a patch of a missing/unreadable config fails softly (never throws)', () => {
    const missing = path.join(os.tmpdir(), `lol-nope-${process.pid}.json`);
    assert.equal(patchSection(missing, 'llamacpp', { alias: 'x' }).ok, false);
    assert.equal(patchConfigFile(null, (r) => r).ok, false);
});

// ---- the admin routes the panel drives -------------------------------------
test('selfServer routes every backend/model control, all behind the token', async () => {
    const calls = [];
    const rec = (k) => (...a) => { calls.push([k, ...a]); return { ok: true }; };
    const control = {
        getAdminState: async () => ({}),
        setBackend: rec('backend'),
        setAdvertisedName: rec('name'),
        setSlots: rec('slots'),
        setLlamacppModel: rec('lcmodel'),
        addLibraryModel: rec('libadd'),
        removeLibraryModel: rec('librm'),
        pullOllamaModel: rec('pull'),
        removeOllamaModel: rec('olrm'),
        setModelAlias: rec('malias'),
        applyFarmSettings: rec('apply'),
        setComfyqHosts: rec('cqhosts'),
    };
    const server = startSelfServer({ httpPort: 0, getSnapshot: () => ({}), host: '127.0.0.1', control, adminToken: 'secret' });
    await new Promise((r) => { if (server.listening) r(); else server.once('listening', r); });
    const base = `http://127.0.0.1:${server.address().port}`;
    const post = (p, body, tok = 'secret') => fetch(base + p, {
        method: 'POST',
        headers: { 'content-type': 'application/json', authorization: `Bearer ${tok}` },
        body: JSON.stringify(body),
    });
    try {
        // Every mutation must be gated — these change what the whole LAN is served.
        assert.equal((await post('/lol/admin/backend', { engine: 'ollama' }, 'nope')).status, 401);
        assert.equal(calls.length, 0, 'an unauthorized call must not reach control');

        assert.equal((await post('/lol/admin/backend', { engine: 'ollama' })).status, 200);
        await post('/lol/admin/name', { name: 'Studio' });
        await post('/lol/admin/slots', { slots: 4 });
        await post('/lol/admin/llamacpp/model', { id: 'q' });
        await post('/lol/admin/llamacpp/library/add', { url: 'https://h.co/x.gguf' });
        await post('/lol/admin/llamacpp/library/remove', { id: 'q' });
        await post('/lol/admin/ollama/pull', { id: 'gemma4:12b' });
        await post('/lol/admin/ollama/remove', { id: 'gemma4:12b' });
        await post('/lol/admin/model/alias', { id: 'gemma4:12b', alias: 'tutor' });
        await post('/lol/admin/apply', { name: 'Studio', slots: 2, context: 'auto' });
        assert.equal((await post('/lol/admin/comfyq/hosts', { hosts: ['10.10.16.58'] }, 'nope')).status, 401, 'ComfyQ\'s addresses too');
        await post('/lol/admin/comfyq/hosts', { hosts: ['10.10.16.58', 'an-a6000:3001'] });

        assert.deepEqual(calls.map((c) => c[0]),
            ['backend', 'name', 'slots', 'lcmodel', 'libadd', 'librm', 'pull', 'olrm', 'malias', 'apply', 'cqhosts']);
        assert.deepEqual(calls[10][1], ['10.10.16.58', 'an-a6000:3001'], 'the whole list reaches setComfyqHosts');
        assert.deepEqual(calls[9][1], { name: 'Studio', slots: 2, context: 'auto' }, 'the whole change set reaches applyFarmSettings');
        assert.equal(calls[0][1], 'ollama');
        assert.equal(calls[1][1], 'Studio');
        assert.equal(calls[2][1], 4);
        assert.equal(calls[3][1].id, 'q', 'the whole body reaches setLlamacppModel (id OR url)');
        assert.equal(calls[6][1], 'gemma4:12b');
        assert.deepEqual(calls[8].slice(1), ['gemma4:12b', 'tutor'], 'id + alias reach setModelAlias');
    } finally { server.close(); }
});

test('per-model alias outranks the global modelAlias; unnamed models keep their checkpoint id', () => {
    // Owner call 2026-08-28: every downloaded model defaults to its checkpoint
    // name; the admin can override each one (the panel's per-model Rename).
    const c = defaultConfig();
    c.llamacpp.enabled = false;
    c.models = [{ id: 'gemma4:12b', default: true }, { id: 'qwen2.5-coder:14b' }];
    c.modelAlias = 'assistant';
    let names = servedEntries(c).map((e) => e.servedName);
    assert.deepEqual(names, ['assistant', 'qwen2.5-coder:14b'], 'global alias names the default; the rest keep their id');
    c.models[0].alias = 'tutor';                       // per-model rename of the default
    c.models[1].alias = 'coder';
    names = servedEntries(c).map((e) => e.servedName);
    assert.deepEqual(names, ['tutor', 'coder'], 'a per-model alias wins over the global one');
});

test('sharded GGUF: any part URL resolves to the full set; weights sum ALL shards', () => {
    const lc = require('../src/llamacpp');
    const os = require('os');
    const pathMod = require('path');
    const base = 'https://huggingface.co/unsloth/Qwen3.8-Flash-Next-GGUF/resolve/main/UD-IQ1_S/Qwen3.8-Flash-Next-UD-IQ1_S';
    // Pasting part 2 (or 3) must still yield shard 1 as the entry point + all siblings.
    const parts = lc.shardUrls(base + '-00002-of-00003.gguf');
    assert.equal(parts.length, 3);
    assert.ok(parts[0].endsWith('-00001-of-00003.gguf'));
    assert.ok(parts[2].endsWith('-00003-of-00003.gguf'));
    assert.equal(lc.normalizeModelUrl(base + '-00003-of-00003.gguf'), parts[0]);
    // Single files pass through untouched.
    assert.equal(lc.shardUrls('https://x/y/model.gguf'), null);
    assert.equal(lc.normalizeModelUrl('https://x/y/model.gguf'), 'https://x/y/model.gguf');

    // The VRAM budget must see the SUM of the shards — shard 1 of a split model
    // can be a few MB of metadata while the tensors live in its siblings.
    const dir = fs.mkdtempSync(pathMod.join(os.tmpdir(), 'lol-shards-'));
    const mk = (name, bytes) => fs.writeFileSync(pathMod.join(dir, name), Buffer.alloc(bytes));
    mk('m-00001-of-00003.gguf', 10);
    mk('m-00002-of-00003.gguf', 5000);
    mk('m-00003-of-00003.gguf', 2000);
    assert.equal(lc.weightsBytesFor(pathMod.join(dir, 'm-00001-of-00003.gguf')), 7010);
    mk('single.gguf', 123);
    assert.equal(lc.weightsBytesFor(pathMod.join(dir, 'single.gguf')), 123);
    fs.rmSync(dir, { recursive: true, force: true });

    // The advertised name drops the shard index (cosmetic, but it IS the label).
    assert.equal(ggufName(base + '-00001-of-00003.gguf'), 'Qwen3.8-Flash-Next-UD-IQ1_S');
});

// ---- switching feedback + performance + fit (2026-08-26) --------------------
const perfMod = require('../src/perf');

test('snapshot carries the in-flight admin job as `busy` (live thunk, active only)', () => {
    const c = defaultConfig();
    const job = { id: 'j-1', kind: 'model', label: 'Loading X', message: 'downloading', percent: 40, done: false, bytes: 10, total: 25 };
    const s1 = buildSnapshot(c, { getJob: () => job });
    assert.deepEqual(s1.busy, { kind: 'model', label: 'Loading X', message: 'downloading', percent: 40 }, 'what clients read, not the panel\'s job view');
    const s2 = buildSnapshot(c, { getJob: () => null });
    assert.equal(s2.busy, null, 'no job → busy null');
    assert.equal(buildSnapshot(c, { getJob: () => ({ ...job, done: true }) }).busy, null, 'a finished job lingers for the panel, not for clients');
    const s3 = buildSnapshot(c, {});
    assert.equal(s3.busy, null, 'older farms without the thunk stay well-formed');
});

test('perf: prometheus parse + true tok/s while generating (not wall-clock)', () => {
    const text = [
        '# HELP llamacpp:tokens_predicted_total x',
        'llamacpp:tokens_predicted_total 1000',
        'llamacpp:tokens_predicted_seconds_total 10',
        'llamacpp:prompt_tokens_total 400',
        'llamacpp:prompt_seconds_total 2',
        'llamacpp:requests_processing 1',
        'llamacpp:requests_deferred 2',
        'llamacpp:kv_cache_usage_ratio 0.25',
    ].join('\n');
    const m = perfMod.parsePrometheus(text);
    assert.equal(m['llamacpp:tokens_predicted_total'], 1000);
    const prev = perfMod.metricsSample(m, 0);
    // 60 s of wall clock later, but only 2 s were spent generating 100 tokens:
    // the honest rate is 50 tok/s, not 100/60.
    const m2 = { ...m, 'llamacpp:tokens_predicted_total': 1100, 'llamacpp:tokens_predicted_seconds_total': 12 };
    const cur = perfMod.metricsSample(m2, 60000);
    const r = perfMod.sampleRates(prev, cur);
    assert.equal(r.genTokSec, 50);
    assert.equal(prev.queued, 2);
    // A restarted llama-server resets its counters — the stale baseline must be
    // flagged, not reported as a huge negative rate.
    const r2 = perfMod.sampleRates(cur, perfMod.metricsSample({ 'llamacpp:tokens_predicted_total': 5, 'llamacpp:tokens_predicted_seconds_total': 1 }, 70000));
    assert.equal(r2.reset, true);
});

test('fitBudget: refuses the exact shape that took AN-VR-01 down', () => {
    // The live incident: 256k context saved from the panel onto a 12 GB card.
    // llama-server "worked" (Windows overcommits) at a few tok/s.
    const bad = perfMod.fitBudget({ vramGb: 12, weightsGb: 6.9, mmprojGb: 0.8, kvCacheType: 'q4_0', contextLength: 262144 });
    assert.equal(bad.fits, false);
    assert.ok(bad.needGb > 20, '256k of q4_0 KV is ~19 GB on its own');
    assert.ok(bad.maxContext >= 16384 && bad.maxContext < 65536, 'a sane ceiling for 12 GB');
    const ok = perfMod.fitBudget({ vramGb: 12, weightsGb: 6.9, mmprojGb: 0.8, kvCacheType: 'q4_0', contextLength: 16384 });
    assert.equal(ok.fits, true, 'the shipped default fits the fleet card');
    // Unknown VRAM (unified memory, no nvidia-smi) → NO verdict, never a refusal.
    const unknown = perfMod.fitBudget({ vramGb: 0, weightsGb: 6.9, contextLength: 262144 });
    assert.equal(unknown.fits, null);
    assert.equal(unknown.maxContext, null);
});

test('fitBudget: budgets against the VRAM FREE at sizing time, less the reserve — not the whole card (plan 0.7)', () => {
    // The PRO 6000 beside ComfyUI: 96 GB card, ~45 GB held by another app.
    const shape = { vramGb: 96, weightsGb: 7.8, mmprojGb: 0.9, kvCacheType: 'q4_0', contextLength: 262144 };
    const alone = perfMod.fitBudget(shape);
    const shared = perfMod.fitBudget({ ...shape, freeGb: 51 });
    assert.equal(alone.usableGb, 96, 'free unknown → the whole card, as before');
    assert.equal(shared.usableGb, 51);
    assert.ok(shared.maxContext < alone.maxContext, `${shared.maxContext} < ${alone.maxContext}`);
    const need = (ctx) => 7.8 + 0.9 + perfMod.OVERHEAD_GB + (ctx / 16384) * perfMod.KV_GB_PER_16K.q4_0;
    assert.ok(need(shared.maxContext) <= 51 - perfMod.MARGIN_GB, 'the pool it picks fits what was free');
    assert.ok(need(alone.maxContext) > 51, 'the old total-VRAM pick would not have');
    assert.equal(perfMod.fitBudget({ ...shape, freeGb: 120 }).maxContext, alone.maxContext, 'free never counts past the card');
    const reserved = perfMod.fitBudget({ ...shape, freeGb: 51, reserveGb: 10 });
    assert.equal(reserved.usableGb, 41, 'llamacpp.gpuReserveGb comes off the top');
    assert.ok(reserved.maxContext < shared.maxContext);
    const small = perfMod.fitBudget({ ...shape, freeGb: 20 });
    assert.deepEqual([alone.fits, small.fits], [true, false], '262144 fits the empty card, not 20 GB of it');
    assert.equal(ConfigSchema.parse({}).llamacpp.gpuReserveGb, 0);
    assert.equal(ConfigSchema.safeParse({ llamacpp: { gpuReserveGb: -1 } }).success, false);
});

test('llama.cpp auto context: nothing fits the free VRAM → the 4096 floor, not 16384; no verdict → 16384 (review 2026-10-07)', () => {
    const { autoLlamacppContext } = require('../src/commands/up');
    const full = perfMod.fitBudget({ vramGb: 96, freeGb: 9, weightsGb: 7.8, mmprojGb: 0.9, kvCacheType: 'q4_0', contextLength: 16384 });
    assert.equal(full.maxContext, 0, 'the weights alone fill what is free');
    assert.equal(autoLlamacppContext(full), 4096);
    assert.equal(autoLlamacppContext({ maxContext: 65536 }), 65536, 'what fits');
    assert.equal(autoLlamacppContext({ maxContext: null }), 16384, 'no VRAM reading');
    assert.equal(autoLlamacppContext(null), 16384, 'no model file to read');
});

// BONSAI_DEFAULT_PLAN step 3 (approved 2026-11-26): the draft head's memory counted when mtp is on, measured 2026-11-27
// on Ternary Bonsai 2.5 27B Q2_0-mtp, llama.cpp b12377, one person (the card with the draft on less off).
test('fitBudget counts the draft head\'s own memory when mtp is on, as measured; off, nothing changes', () => {
    const r1 = (x) => Math.round(x * 10) / 10;
    const shape = { vramGb: 96, weightsGb: 7.9, kvCacheType: 'q4_0', contextLength: 16384 };
    assert.deepEqual(perfMod.fitBudget({ ...shape, mtp: false }), perfMod.fitBudget(shape), 'off: as before');
    const MiB = 2 ** 20 / 1e9;
    // [shared context, slots, measured MiB]: one slot at 16k/64k/128k, then 2 and 4 slots at 64k (`--kv-unified`)
    for (const [ctx, slots, measured] of [[16384, 1, 746], [65536, 1, 956], [131072, 1, 1276], [65536, 2, 1254], [65536, 4, 1852]]) {
        const d = r1(perfMod.fitBudget({ ...shape, contextLength: ctx, mtp: true, slots }).needGb - perfMod.fitBudget({ ...shape, contextLength: ctx, slots }).needGb);
        const m = measured * MiB;
        assert.ok(d >= m - 0.1 && d <= m + 0.3, `${ctx} tokens, ${slots} slot(s): the term ${d} GB for ${m.toFixed(2)} measured`);
    }
    const small = { vramGb: 12, weightsGb: 7.9, mmprojGb: 0.63, kvCacheType: 'q4_0' };
    const withDraft = perfMod.fitBudget({ ...small, mtp: true }).maxContext;
    assert.ok(withDraft >= 4096 && withDraft < perfMod.fitBudget(small).maxContext, `a 12 GB card: less context with the draft (${withDraft}), still one that runs`);
    const up = fs.readFileSync(path.join(__dirname, '..', 'src', 'commands', 'up.js'), 'utf8');
    assert.ok(/mtp: !!config\.llamacpp\.mtp,[^\n]*\n\s*slots: config\.llamacpp\.parallel,/.test(up), 'the farm sizes llama.cpp with the draft counted, for its slots');
});

test('shouldEvictOllama: only under pressure, only when idle, only llama.cpp engine', () => {
    const base = { llamacppOn: true, vramUsedGb: 11.5, vramTotalGb: 12, gpuUtil: 3, loadedCount: 1 };
    assert.equal(perfMod.shouldEvictOllama(base), true, 'full + idle + loaded → evict');
    assert.equal(perfMod.shouldEvictOllama({ ...base, gpuUtil: 80 }), false, 'never mid-generation/extraction');
    assert.equal(perfMod.shouldEvictOllama({ ...base, vramUsedGb: 8 }), false, 'no pressure → leave it warm');
    assert.equal(perfMod.shouldEvictOllama({ ...base, llamacppOn: false }), false, 'Ollama engine keeps its own models');
    assert.equal(perfMod.shouldEvictOllama({ ...base, loadedCount: 0 }), false);
    assert.equal(perfMod.shouldEvictOllama({ ...base, vramTotalGb: 0 }), false, 'unknown VRAM → hands off');
});

test('clock watch: a GPU busy but stuck under half its max clock (the GB10 latch) is said on the panel; idle clocks and a dip are not (owner 2026-10-07)', () => {
    const feed = (w, g, n = 1) => { let r; for (let i = 0; i < n; i++) r = w(g); return r; };
    const healthy = { gpuUtil: 94, smMhz: 2464, smMaxMhz: 2502 };   // the Spark after the drain, under load
    const latched = { gpuUtil: 94, smMhz: 702, smMaxMhz: 2502 };    // the Spark before it (92–96 % at 702 MHz)
    const idle = { gpuUtil: 0, smMhz: 202, smMaxMhz: 3090 };        // an idle PRO 6000 clocks down on purpose
    let w = perfMod.makeClockWatch();
    assert.equal(feed(w, healthy, 5), null);
    assert.equal(feed(w, idle, 10), null, 'an idle GPU at a low clock is normal');
    assert.equal(feed(w, latched, 2), null, 'two busy samples are not yet sustained');
    assert.equal(w(latched), 702, 'the third in a row raises it');
    assert.equal(feed(w, { ...latched, gpuUtil: 3 }, 20), 702, 'idle samples keep it: the latch outlives the load');
    assert.equal(w(healthy), null, 'one busy sample at a normal clock clears it');
    w = perfMod.makeClockWatch();
    const dip = { gpuUtil: 90, smMhz: 900, smMaxMhz: 2502 };
    assert.equal([dip, dip, healthy, dip, dip].map(w).every((r) => r === null), true, 'a dip that recovers never raises it');
    assert.equal(w({ ...dip, smMhz: 1300 }), null, 'half the max clock or above is not stuck');
    for (const g of [{ ...latched, smMhz: null }, { ...latched, gpuUtil: null }, null]) {
        w = perfMod.makeClockWatch();
        assert.equal(feed(w, g, 5), null, `no verdict without the readings: ${JSON.stringify(g)}`);
    }
    // A GB10 may not report its max clock: the fixed floor still catches the latch.
    w = perfMod.makeClockWatch();
    assert.equal(feed(w, { ...latched, smMaxMhz: null }, 3), 702, 'no max clock reported: 702 MHz busy is still stuck');
    // A 300 W card dipping under half its max mid-prefill, but well above the floor, is not stuck.
    w = perfMod.makeClockWatch();
    assert.equal(feed(w, { gpuUtil: 99, smMhz: 1350, smMaxMhz: 2850 }, 5), null, 'a power-capped dip above the floor is not stuck');
    const render = loadPanel();
    const gpu = { gpuUtil: 94, vramUsedGb: 80, vramTotalGb: 119, smMhz: 702, smMaxMhz: 2502 };
    const html = render(adminState({ health: { hostsUp: 1, hostsTotal: 1, proxyUp: true, host: null, gpu: { ...gpu, stuckMhz: 702 } } }));
    assert.ok(html.includes('The GPU is stuck at a low clock (702 MHz): fully power the box off (unplug it for a minute), then start it again.'), 'the warning line');
    assert.ok(!render(adminState({ health: { hostsUp: 1, hostsTotal: 1, proxyUp: true, host: null, gpu: { ...gpu, stuckMhz: null } } })).includes('stuck at a low clock'), 'no latch, no line');
    assert.ok(!render(adminState()).includes('stuck at a low clock'), 'no GPU readings, no line');
});

test('llama-server argv exposes /metrics for the performance monitor', () => {
    const c = defaultConfig();
    assert.ok(llamacpp.argsFor(c, 'M.gguf', null).includes('--metrics'));
});

test('KV cache defaults: Ollama q8_0 (flash-attention gated), llama.cpp RAM cache auto-sized', () => {
    const c = defaultConfig();
    assert.equal(c.ollama.kvCacheType, 'q8_0', 'quantized KV = twice the context in the same VRAM, on by default');
    assert.equal(c.llamacpp.cacheRam, 'auto');
    assert.equal(ConfigSchema.safeParse({ ollama: { kvCacheType: 'q5_1' } }).success, false, 'only f16/q8_0/q4_0 are valid');
    // argv: auto sizes from system RAM within [8192, 32768]; explicit values pass through.
    const args = llamacpp.argsFor(c, 'M.gguf', null);
    const i = args.indexOf('--cache-ram');
    assert.ok(i >= 0, 'RAM prompt cache must be sized explicitly');
    const mib = parseInt(args[i + 1], 10);
    assert.ok(mib >= 8192 && mib <= 32768, `auto cache-ram out of range: ${mib}`);
    c.llamacpp.cacheRam = 0;
    const off = llamacpp.argsFor(c, 'M.gguf', null);
    assert.equal(off[off.indexOf('--cache-ram') + 1], '0', 'cacheRam 0 must disable, not fall back to auto');
});

test('virtual interfaces never reach the beacon or the advertised addresses', () => {
    // Live 2026-09-03: Docker's compose bridge (br-<hash>, 172.22.0.1) got
    // beaconed on, and the client on the same box flapped its farm endpoint
    // between the bridge and the real LAN IP — restarting its engine forever.
    const { isVirtualIfaceName } = require('../src/net');
    for (const bad of ['docker0', 'br-1a2bc3d4', 'veth1ab', 'virbr0', 'vmnet8', 'vboxnet0', 'tailscale0', 'wg0', 'vEthernet (WSL)', 'podman1']) {
        assert.ok(isVirtualIfaceName(bad), `${bad} must be filtered`);
    }
    for (const good of ['eno1', 'eth0', 'wlan0', 'en0', 'Ethernet', 'Wi-Fi', 'br0', 'bridge0']) {
        assert.ok(!isVirtualIfaceName(good), `${good} is a real NIC (plain br0 is a server bridge, not compose's br-<hex>)`);
    }
});

test('panel context dropdown adapts to the model: 1M offers 1M, 32k stops at 32k', () => {
    const html = fs.readFileSync(path.join(__dirname, '..', 'src', 'admin', 'index.html'), 'utf8');
    const start = html.indexOf('function ctxOptions');
    const end = html.indexOf('function bindApply');
    assert.ok(start > 0 && end > start, 'panel source moved — update the extraction anchors');
    const ctx = { out: null };
    // eslint-disable-next-line no-new-func
    new Function('ctx', html.slice(start, end) + '; ctx.out = { ctxOptions, fmtK };')(ctx);
    const { ctxOptions, fmtK } = ctx.out;
    const values = (s) => [...s.matchAll(/value="(\d+)"/g)].map((m) => parseInt(m[1], 10));

    // 1M-native model (the live nemotron ask): doubled steps + the max itself.
    const big = ctxOptions('auto', 262144, null, 1048576);
    const bv = values(big);
    assert.ok(bv.includes(524288) && bv.includes(1048576), `1M model must offer 512k and 1M, got ${bv}`);
    assert.ok(big.includes('everything this model can read'), 'the model-max option says what it is');
    assert.ok(big.includes('1M tokens'), 'fmtK renders 1M, not 1024k');

    // Small-native model: never offer windows it cannot read.
    const small = values(ctxOptions('auto', 16384, null, 32768));
    assert.equal(Math.max(...small), 32768, `32k model must stop at 32k, got ${small}`);

    // Native unknown (probe pending): the base list, top 262144.
    const base = values(ctxOptions('auto', null, null, null));
    assert.equal(Math.max(...base), 262144);

    // VRAM advisories still ride along: options past fit.maxContext are flagged, not dropped.
    const flagged = ctxOptions('auto', null, { maxContext: 65536, vramGb: 12 }, 1048576);
    assert.ok(/data-over="1"[^>]*>131072|value="131072"[^>]*data-over="1"/.test(flagged.replace(/\n/g, '')), 'oversized options carry the advisory flag');
    assert.ok(!flagged.includes('disabled'), 'advisory, never disabled');
    assert.equal(fmtK(524288), '512k');
});

test('unified KV pool + strict slot routing ride the argv (verified live 2026-09-03)', () => {
    const c = defaultConfig();
    const args = llamacpp.argsFor(c, 'M.gguf', null);
    assert.ok(args.includes('--kv-unified'), 'solo user must get the FULL window (n_ctx_slot = ctx, measured)');
    const i = args.indexOf('--slot-prompt-similarity');
    assert.ok(i >= 0 && args[i + 1] === '0.4', 'upstream default 0.1 routes chats onto barely-matching caches');
    c.llamacpp.kvUnified = false;
    assert.ok(!llamacpp.argsFor(c, 'M.gguf', null).includes('--kv-unified'), 'kvUnified:false restores the hard split');
});

test('cacheHitRatio: cached vs processed prompt tokens between two samples', () => {
    const { metricsSample, sampleRates } = require('../src/perf');
    const mk = (pred, predSec, prompt, cached) => metricsSample({
        'llamacpp:tokens_predicted_total': pred, 'llamacpp:tokens_predicted_seconds_total': predSec,
        'llamacpp:prompt_tokens_total': prompt, 'llamacpp:prompt_seconds_total': predSec,
        'llamacpp:prompt_tokens_cached_total': cached,
    }, Date.now());
    // The live measurement: repeated 3182-token prompt → processed 518, cached 2666.
    const r = sampleRates(mk(100, 10, 3182, 0), mk(140, 12, 3700, 2666));
    assert.equal(r.cacheHitRatio, 0.84, `84% of the window's prompt tokens came from cache, got ${r.cacheHitRatio}`);
    // No prompt traffic in the window → null, never NaN or 0-pretending-to-be-data.
    const idle = sampleRates(mk(100, 10, 3182, 500), mk(120, 11, 3182, 500));
    assert.equal(idle.cacheHitRatio, null);
    // Old builds without the counter → null (kvUsed already handles absence the same way).
    const old = sampleRates(
        metricsSample({ 'llamacpp:tokens_predicted_total': 1, 'llamacpp:tokens_predicted_seconds_total': 1, 'llamacpp:prompt_tokens_total': 10 }, 1),
        metricsSample({ 'llamacpp:tokens_predicted_total': 2, 'llamacpp:tokens_predicted_seconds_total': 2, 'llamacpp:prompt_tokens_total': 30 }, 2));
    assert.equal(old.cacheHitRatio, null);
});

test('KV cache-reuse rides the argv — except under MTP, which conflicts', () => {
    const c = defaultConfig();
    const args = llamacpp.argsFor(c, 'M.gguf', null);
    const i = args.indexOf('--cache-reuse');
    assert.ok(i >= 0 && args[i + 1] === '256', 'follow-up turns must not reprocess the whole history');
    c.llamacpp.mtp = true;
    assert.ok(!llamacpp.argsFor(c, 'M.gguf', null).includes('--cache-reuse'), 'speculative decoding conflicts with cache shifting');
});

test('llamacpp.supported() answers whether a prebuilt exists for THIS platform', () => {
    // win-x64: ggml-org's zips; linux-arm64 (a DGX Spark): our CI's tarball (build-llamacpp-arm64.yml). Every other platform
    // falls back to Ollama, not dies. Asked for each platform, so the test means the same on any machine (it read win-x64
    // only, and failed on the Spark once linux-arm64 had a build: night n° 24).
    const has = (p, a) => llamacpp.assetsFor(p, a) !== null;
    assert.deepEqual(['win32 x64', 'linux arm64', 'linux x64', 'darwin arm64', 'win32 arm64'].map((k) => has(...k.split(' '))), [true, true, false, false, false]);
    assert.equal(llamacpp.supported(), has(process.platform, process.arch), 'supported() answers for this platform');
});

test('engine failure explains the REAL error, not a canned MTP guess', () => {
    // The live 2026-08-28 case: a too-new architecture, MTP off — the old message
    // blamed MTP anyway.
    const qwen = llamacpp.explainEngineFailure([
        "0.00.291.396 E llama_model_load: error loading model: unknown model architecture: 'qwen4exp'",
        '0.00.291.403 E llama_model_load_from_file_impl: failed to load model',
    ]);
    assert.ok(qwen.includes("'qwen4exp'"), 'names the unknown architecture');
    assert.ok(qwen.includes(llamacpp.PINNED_BUILD), 'names the build that is too old');
    assert.ok(!/MTP/.test(qwen), 'does not blame MTP for an architecture problem');
    // Qwen4's GGUF on b12774 (night n° 38): it fails on the tokenizer first, and its last two lines name only the path.
    const tok = llamacpp.explainEngineFailure([
        "0.00.299.548 E llama_model_load: error loading model: error loading model vocabulary: unknown pre-tokenizer type: 'qwen4'",
        '0.00.299.554 E llama_model_load_from_file_impl: failed to load model',
        "0.00.415.892 E cmn  common_init_: failed to load model 'C:/m/sha256-daea797e'",
        "0.00.415.894 E srv    load_model: failed to load model, 'C:/m/sha256-daea797e'",
    ]);
    assert.equal(tok, `This model's tokenizer ('qwen4') is newer than the farm's llama.cpp build (${llamacpp.PINNED_BUILD}) — it needs a farm update with a newer pin. Until then, pick a different model.`);
    // The MTP case still gets its targeted explanation.
    const mtp = llamacpp.explainEngineFailure(["E model doesn't contain MTP layers"]);
    assert.ok(/MTP/.test(mtp) && /turn MTP off/.test(mtp));
    // Unrecognized errors are quoted verbatim instead of guessed at.
    const other = llamacpp.explainEngineFailure(['I srv init: fine', 'E cuda: out of memory']);
    assert.ok(other.includes('out of memory'));
    // Nothing captured (instant spawn failure) still yields a pointer, not a guess.
    assert.ok(/farm log/.test(llamacpp.explainEngineFailure([])));
});


// ---- audit-driven regression tests (iteration 1, 2026-08-26) -----------------

test('extract() really extracts — the zipPath regression shipped because nothing ran it', async () => {
    // Windows-only smoke (the fleet's platform): a real zip through the real code.
    if (process.platform !== 'win32') return 'skip';
    const { execFileSync } = require('child_process');
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'lol-extract-'));
    fs.writeFileSync(path.join(tmp, 'hello.txt'), 'hi');
    const zip = path.join(tmp, 'a.zip');
    execFileSync('powershell', ['-NoProfile', '-Command',
        `Compress-Archive -Path '${path.join(tmp, 'hello.txt')}' -DestinationPath '${zip}'`]);
    const dest = path.join(tmp, 'out');
    await llamacpp.extract(zip, dest);
    assert.ok(fs.existsSync(path.join(dest, 'hello.txt')), 'zip extracted');
    fs.rmSync(tmp, { recursive: true, force: true });
});

test('a dead ENGINE makes the farm unhealthy (clients must fail over)', () => {
    const c = defaultConfig();
    assert.equal(buildSnapshot(c, { proxyUp: true, hostsUp: 1, engineUp: true }).healthy, true);
    assert.equal(buildSnapshot(c, { proxyUp: true, hostsUp: 1, engineUp: false }).healthy, false,
        'llama-server died → unhealthy, even with proxy + Ollama hosts up');
    // Old farms / Ollama engine never set engineUp — absence must not read as dead.
    assert.equal(buildSnapshot(c, { proxyUp: true, hostsUp: 1 }).healthy, true);
});

test('keep-warm rides the generated routing (engine-correct on every host)', () => {
    const c = defaultConfig();
    c.llamacpp.enabled = false;
    const dep = buildLitellmConfig(c).model_list[0];
    // '-1' in the config goes out as the NUMBER -1: Ollama reads a JSON number as seconds (litellm.js keepAliveValue).
    assert.equal(dep.litellm_params.keep_alive, -1,
        'without this, any user request reset expiry to the server default — after a fallback that was 5m and every pause cost a model reload');
});

test('llama.cpp vision flag comes from the projector, not faith', () => {
    const c = defaultConfig();
    c.llamacpp.enabled = true;
    assert.ok(buildLitellmConfig(c).model_list[0].model_info.supports_vision, 'default model ships a projector');
    c.llamacpp.mmproj = null;
    assert.ok(!buildLitellmConfig(c).model_list[0].model_info,
        'text-only gguf must not advertise vision — OWUI would offer image upload that fails');
});

test('coordinator skips password-protected peers in the ROUTING too', () => {
    const c = defaultConfig();
    // Even if a keyed peer slipped past discovery filtering, the routing generator
    // is not the layer that knows about keys — discovery filters. This test pins
    // the DISCOVERY contract instead: a requiresKey snapshot is excluded.
    // (see discoverPeers in up.js — filter includes !p.snap.requiresKey)
    const upSrc = fs.readFileSync(path.join(__dirname, '..', 'src', 'commands', 'up.js'), 'utf8');
    assert.ok(upSrc.includes('!p.snap.requiresKey'), 'discoverPeers filters keyed peers');
    assert.ok(upSrc.includes('skipping password-protected peer'), 'and says so in the log');
});

test('gguf: native max + KV geometry from the real fleet model file', () => {
    const gguf = require('../src/gguf');
    const mp = path.join(__dirname, '..', '.models', 'Qwen3.8-27B-UD-IQ2_S.gguf');
    if (!fs.existsSync(mp)) return 'skip';   // fresh checkout — covered on fleet boxes
    const meta = gguf.readGgufMeta(mp);
    assert.equal(meta.contextLength, 262144, 'native max read from the header');
    const rate = gguf.kvGbPer16k(meta, 'q4_0');
    assert.ok(Math.abs(rate - 1.208) < 0.01, `computed KV rate ${rate} must match the measured 1.2 GB/16k`);
});

test('config: llamacpp.contextLength accepts auto (the default) and numbers, rejects junk', () => {
    assert.equal(ConfigSchema.parse({}).llamacpp.contextLength, 'auto');
    assert.equal(ConfigSchema.parse({ llamacpp: { contextLength: 32768 } }).llamacpp.contextLength, 32768);
    assert.ok(!ConfigSchema.safeParse({ llamacpp: { contextLength: 'huge' } }).success);
});

test('backendInfo never leaks the string auto into arithmetic consumers', () => {
    const c = defaultConfig();                     // contextLength: 'auto'
    c.llamacpp.enabled = true;
    const be = backendInfo(c, {});
    assert.equal(be.contextLength, null, 'unresolved auto → null, not a string');
    assert.equal(be.contextAuto, true);
    c.llamacpp.contextResolved = 65536;            // what `lol up` sets before spawn
    const be2 = backendInfo(c, {});
    assert.equal(be2.contextLength, 65536);
    assert.equal(be2.contextPerSlot, 65536);
});

test('backendInfo never asserts Ollama settings it cannot verify', () => {
    const c = defaultConfig();                       // kvCacheType q8_0, numParallel 2
    // Daemon we started: our env applied, so the config IS the truth.
    const managed = backendInfo(c, { hostsUp: 1, ollamaManaged: true });
    assert.equal(managed.kvCacheType, 'q8_0');
    assert.equal(managed.slotsVerified, true);
    assert.equal(managed.slots, 2);
    // Daemon somebody else started: same numbers requested, but unverifiable.
    // The live 2026-09-07 case — advertised q8_0/2 while it ran f16/n_slots=1.
    const foreign = backendInfo(c, { hostsUp: 1, ollamaManaged: false });
    assert.equal(foreign.kvCacheType, null, 'unknown KV type must be null, never a hardcoded f16');
    assert.equal(foreign.slotsVerified, false);
    assert.equal(foreign.slots, 2, 'still reported (seats keep using it) — but flagged');
    // Old callers / llama.cpp are unaffected.
    assert.equal(backendInfo(c, {}).slotsVerified, true, 'absent flag = assume managed');
    const lc = defaultConfig(); lc.llamacpp.enabled = true;
    assert.equal(backendInfo(lc, {}).slotsVerified, true, 'we spawn llama-server ourselves');
});

// ---- download progress feedback (owner report 2026-09-10) -------------------
const upMod = require('../src/commands/up');

test('pullModel hands callers the PARSED object on every line, not a status string', async () => {
    // The regression this locks: pullModel used to emit obj.status (a string) and
    // only when the status CHANGED, so total/completed/digest never reached the
    // caller and a long single-layer download emitted nothing at all — the admin
    // panel's pull bar sat on 'starting …' for the whole download.
    const http = require('http');
    const srv = http.createServer((req, res) => {
        res.writeHead(200, { 'content-type': 'application/x-ndjson' });
        // Two progress lines with the SAME status — the old code emitted one.
        res.write(JSON.stringify({ status: 'pulling manifest' }) + '\n');
        res.write(JSON.stringify({ status: 'pulling abc123', digest: 'sha256:abc123', total: 1000, completed: 100 }) + '\n');
        res.write(JSON.stringify({ status: 'pulling abc123', digest: 'sha256:abc123', total: 1000, completed: 600 }) + '\n');
        res.write(JSON.stringify({ status: 'success' }) + '\n');
        res.end();
    });
    await new Promise((r) => srv.listen(0, '127.0.0.1', r));
    const seen = [];
    try {
        await ollama.pullModel(`http://127.0.0.1:${srv.address().port}`, 'x:1b', (o) => seen.push(o));
    } finally { srv.close(); }
    assert.equal(seen.length, 4, 'every line reaches the caller, including repeats of one status');
    assert.ok(seen.every((o) => o && typeof o === 'object'), 'objects, never strings');
    assert.equal(seen[1].completed, 100);
    assert.equal(seen[2].completed, 600, 'byte progress within ONE layer must get through');
    assert.equal(seen[1].digest, 'sha256:abc123', 'digest reaches the caller so layers can be summed');
    // And the console formatter turns that into something readable.
    assert.match(ollama.pullProgressText(seen[2]), /0\.0\/0\.0 GB \(60%\)/);
    assert.equal(ollama.pullProgressText(seen[0]), 'pulling manifest', 'no byte suffix without a size');
});

test('pullPhase never leaks a raw digest into the UI', () => {
    // The status an operator sees most often is 'pulling <digest>' — the least
    // meaningful string Ollama emits. That must never reach the panel.
    assert.equal(upMod.pullPhase('pulling 8934d96d3f08'), 'downloading');
    assert.equal(upMod.pullPhase('pulling manifest'), 'reading the model index');
    assert.equal(upMod.pullPhase('verifying sha256 digest'), 'checking the download is intact');
    assert.equal(upMod.pullPhase('writing manifest'), 'saving');
    assert.equal(upMod.pullPhase('success'), 'finishing up');
    assert.equal(upMod.pullPhase(''), 'downloading');
    for (const raw of ['pulling 8934d96d3f08', 'pulling manifest', 'verifying sha256 digest']) {
        assert.ok(!/[0-9a-f]{8}|sha256/.test(upMod.pullPhase(raw)), `digest/hash leaked for "${raw}"`);
    }
});

test('makeRateMeter: samples at most once a second, smooths, never goes negative', () => {
    const m = upMod.makeRateMeter();
    let t = 1_000_000;
    const realNow = Date.now;
    Date.now = () => t;
    try {
        assert.equal(m.sample(0).bytesPerSec, null, 'no rate from a single sample');
        t += 500;
        assert.equal(m.sample(50e6).bytesPerSec, null, 'under 1 s is ignored — a chunked stream would swing wildly');
        t += 600;                                  // 1.1 s since the first sample
        const r1 = m.sample(110e6).bytesPerSec;    // 110 MB in 1.1 s = 100 MB/s
        assert.ok(r1 > 90e6 && r1 < 110e6, `first rate ~100 MB/s, got ${r1}`);
        // A restart (next host, layer recount) can move the byte count backwards.
        // That must not produce a negative speed — it keeps the last known rate.
        t += 1000;
        const r2 = m.sample(10e6).bytesPerSec;
        assert.ok(r2 > 0, `backwards bytes must not yield a negative rate, got ${r2}`);
    } finally {
        Date.now = realNow;
    }
});

test('makeRateMeter: bytes that stop moving give no rate (no "about 15341071h left"), and a rate comes back when they move', () => {
    // J22 run by the session, 2026-11-30: Hugging Face's Xet wrote the Whisper model late, the bytes sat at 4 MB of
    // 1.6 GB for ~140 s, and the smoothed rate decayed towards 0 so the panel read "about 15341071h 18m left".
    const m = upMod.makeRateMeter();
    let t = 2_000_000;
    const realNow = Date.now;
    Date.now = () => t;
    try {
        let b = 0;
        m.sample(b);
        for (let i = 0; i < 10; i++) { t += 1000; b += 10e6; m.sample(b); }   // 10 MB/s for 10 s
        let r = null;
        for (let i = 0; i < 60; i++) { t += 1000; r = m.sample(b).bytesPerSec; } // then a minute without a byte
        assert.equal(r, null, `a stalled download has no rate, got ${r}`);
        t += 1000; b += 1.5e9;                                                   // then the file lands at once
        const back = m.sample(b).bytesPerSec;
        assert.ok(back > 0, `a rate comes back once bytes move, got ${back}`);
    } finally {
        Date.now = realNow;
    }
});

test('a download job shows no speed or countdown while its bytes stand still (the panel then shows "running for")', async () => {
    const quiet = { ok() {}, err() {}, info() {}, warn() {}, step() {} };
    const jobs = upMod.makeJobs({ logger: quiet });
    let progress = null;
    const realNow = Date.now;
    let t = 3_000_000;
    Date.now = () => t;
    try {
        const r = jobs.runDownload('model', 'Downloading a model', (p) => { progress = p; return new Promise(() => {}); });
        assert.equal(r.ok, true);
        await Promise.resolve(); await Promise.resolve();
        assert.equal(typeof progress, 'function', 'the body got its progress callback');
        let b = 0;
        progress('downloading', 0, { bytes: b, total: 1.6e9 });
        for (let i = 0; i < 10; i++) { t += 1000; b += 10e6; progress('downloading', 6, { bytes: b, total: 1.6e9 }); }
        const moving = jobs.downloadView();
        assert.ok(moving.bytesPerSec > 0 && moving.etaSec > 0, `a moving download has a speed and a countdown: ${JSON.stringify(moving)}`);
        for (let i = 0; i < 60; i++) { t += 1000; progress('downloading', 6, { bytes: b, total: 1.6e9 }); }
        const still = jobs.downloadView();
        assert.equal(still.bytesPerSec, null, `no speed while the bytes stand still, got ${still.bytesPerSec}`);
        assert.equal(still.etaSec, null, `no countdown while the bytes stand still, got ${still.etaSec}`);
        assert.equal(still.bytes, 100e6, 'the bytes so far stay shown');
    } finally {
        Date.now = realNow;
    }
});

test('panel formats download numbers for a person, not a debugger', () => {
    const html = fs.readFileSync(path.join(__dirname, '..', 'src', 'admin', 'index.html'), 'utf8');
    const start = html.indexOf('function sizeOf');
    const end = html.indexOf('function esc');
    assert.ok(start > 0 && end > start, 'panel source moved — update the extraction anchors');
    const ctx = {};
    new Function('ctx', html.slice(start, end) + '; ctx.out = { sizeOf, rateOf, etaOf };')(ctx);
    const { sizeOf, rateOf, etaOf } = ctx.out;
    // The unit has to follow the number: a 600 MB projector shown as '0.6 GB'
    // hides the progress it is meant to prove.
    assert.equal(sizeOf(600e6), '600 MB');
    assert.equal(sizeOf(14.46e9), '14.5 GB');
    assert.equal(rateOf(48e6), '48 MB/s');
    // ETA is for deciding whether to wait — rounded words, never raw seconds.
    assert.equal(etaOf(10), 'a few seconds left');
    assert.equal(etaOf(42), 'less than a minute left', '42 s is not "a few seconds" — that read as a lie in testing');
    assert.equal(etaOf(70), 'about a minute left');
    assert.equal(etaOf(360), 'about 6 min left');
    assert.match(etaOf(7500), /^about 2h/);
    assert.equal(etaOf(null), '');
});

test('panel: a job that finished well leaves the top after 5 minutes; a failed one stays until the next (review 2026-11-15 L1)', () => {
    const html = fs.readFileSync(path.join(__dirname, '..', 'src', 'admin', 'index.html'), 'utf8');
    const start = html.indexOf('const DONE_BAR_MS');
    const end = html.indexOf('function barOf');
    assert.ok(start > 0 && end > start, 'panel source moved — update the extraction anchors');
    const ctx = {};
    new Function('ctx', html.slice(start, end) + '; ctx.out = { shownBar, DONE_BAR_MS };')(ctx);
    const { shownBar, DONE_BAR_MS } = ctx.out;
    assert.equal(DONE_BAR_MS, 5 * 60 * 1000);
    const now = 1_000_000_000;
    const ok = { label: 'Updating vLLM', done: true, ok: true, finishedAt: now - DONE_BAR_MS - 1 };
    assert.equal(shownBar(ok, now), null, 'a success older than 5 minutes is not drawn');
    assert.equal(shownBar({ ...ok, finishedAt: now - 60_000 }, now).label, 'Updating vLLM', 'a recent success still says so');
    assert.ok(shownBar({ ...ok, ok: false, error: 'no space' }, now), 'a failure stays: it is the only place that says why');
    assert.ok(shownBar({ label: 'Installing vLLM', done: false, startedAt: now - 3_600_000 }, now), 'a running job always shows');
    assert.ok(shownBar({ ...ok, finishedAt: null }, now), 'a farm older than finishedAt keeps its bar');
    assert.equal(shownBar(null, now), null);
});

// ---- external engine (vLLM/SGLang/… — a server we route to but never run) ---
test('external engine config defaults: off, keyless, declared capacity', () => {
    const c = ConfigSchema.parse({});
    assert.equal(c.external.enabled, false, 'must never hijack an existing farm');
    assert.equal(c.external.alias, 'assistant');
    assert.equal(c.external.model, null, 'null = pass the alias through unchanged');
    assert.equal(c.external.apiKey, null);
    assert.equal(c.external.vision, false);
    assert.ok(!ConfigSchema.safeParse({ external: { baseUrl: 'not-a-url' } }).success);
    assert.ok(!ConfigSchema.safeParse({ external: { nope: 1 } }).success, 'strict');
});

test('external engine is exclusive: it alone is routed, peers still aggregate', () => {
    const c = defaultConfig();
    c.external.enabled = true;
    c.external.alias = 'assistant';
    c.external.baseUrl = 'http://127.0.0.1:8000/v1';
    c.external.model = 'deepseek-v4-flash-0731';
    c.llamacpp.enabled = true;              // both on → external wins, llama.cpp stands down
    const doc = buildLitellmConfig(c, [{ openaiBaseUrl: 'http://10.0.0.9:4000/v1', models: ['assistant'] }]);
    const names = doc.model_list.map((m) => m.model_name);
    assert.deepEqual([...new Set(names)], ['assistant'], 'nothing but the external alias is served');
    const local = doc.model_list[0];
    assert.equal(local.litellm_params.model, 'hosted_vllm/deepseek-v4-flash-0731', 'backend is asked for ITS id');
    assert.equal(local.litellm_params.api_base, 'http://127.0.0.1:8000/v1');
    assert.equal(doc.model_list.length, 2, 'local + the peer that serves the alias');
    assert.equal(doc.model_list[1].litellm_params.api_base, 'http://10.0.0.9:4000/v1');
    assert.equal(doc.model_list[1].litellm_params.model, 'openai/assistant', 'a peer is another farm\'s LiteLLM: plain OpenAI');
    // No Ollama deployment may survive — one engine at a time.
    assert.equal(doc.model_list.some((m) => /ollama/.test(m.litellm_params.model)), false);
});

test('external engine: alias passes through when no backend model id is set', () => {
    const c = defaultConfig();
    c.external.enabled = true;
    c.external.alias = 'assistant';
    const doc = buildLitellmConfig(c, []);
    assert.equal(doc.model_list[0].litellm_params.model, 'hosted_vllm/assistant');
    assert.equal(doc.model_list[0].litellm_params.api_key, 'sk-lol-external', 'keyless backends still need a value');
});

test('external engine: snapshot advertises it, and never claims to have measured it', () => {
    const c = defaultConfig();
    c.external.enabled = true;
    c.external.label = 'DeepSeek v4 Flash (vLLM)';
    c.external.contextLength = 384000;
    c.external.parallel = 8;
    const be = backendInfo(c, {});
    assert.equal(be.engine, 'external');
    assert.equal(be.model, 'DeepSeek v4 Flash (vLLM)');
    assert.equal(be.contextLength, 384000);
    assert.equal(be.contextPerSlot, 384000, 'these servers do not split the window across slots');
    assert.equal(be.slots, 8);
    assert.equal(be.slotsVerified, false, 'declared by the operator, not measured');
    const snap = buildSnapshot(c, { endpoint: 'http://10.0.0.5:4000', id: 'x', engineUp: true });
    assert.deepEqual(snap.models.map((m) => m.id), ['assistant'], 'clients see the alias only');
    assert.equal(snap.models[0].underlying, 'DeepSeek v4 Flash (vLLM)', 'the label, not a .gguf name');
    assert.equal(snap.healthy, true);
    // A backend that stops answering must make the farm unhealthy so clients move.
    assert.equal(buildSnapshot(c, { endpoint: 'http://10.0.0.5:4000', id: 'x', engineUp: false }).healthy, false);
});

// ---- seat gate (src/seats.js) ----------------------------------------------
const seatsMod = require('../src/seats');

test('config: seat gate defaults on, 15 min idle release, loopback port derivable', () => {
    const c = ConfigSchema.parse({});
    assert.equal(c.proxy.seatGate, true);
    assert.equal(c.proxy.seatIdleSec, 900);
    assert.equal(c.proxy.internalPort, null);      // up.js derives proxy.port + 1
    assert.ok(!ConfigSchema.safeParse({ proxy: { seatIdleSec: 5 } }).success, 'sub-minute release rejected');
});

test('seats: admit/refresh/full/idle-release lifecycle', () => {
    let t = 1000000;
    const s = seatsMod.createSeats({ capacity: () => 2, idleReleaseSec: () => 600, now: () => t });
    assert.equal(s.admit('10.0.0.1').ok, true, 'first IP takes seat 1');
    s.release('10.0.0.1');
    assert.equal(s.admit('::ffff:10.0.0.1').ok, true, 'v4-mapped spelling is the SAME seat');
    s.release('10.0.0.1');
    assert.equal(s.admit('10.0.0.2').ok, true, 'second IP takes seat 2');
    s.release('10.0.0.2');
    const refused = s.admit('10.0.0.3');
    assert.equal(refused.ok, false, 'third IP refused while both seats fresh');
    assert.equal(refused.cap, 2);
    t += 601 * 1000;                               // both idle past the release window
    assert.equal(s.admit('10.0.0.3').ok, true, 'idle seats were reclaimed');
    assert.equal(s.view().length, 1, 'only the newcomer holds a seat now');
});

test('seats: an in-flight generation is never reaped, however long it streams', () => {
    let t = 1000000;
    const s = seatsMod.createSeats({ capacity: () => 1, idleReleaseSec: () => 600, now: () => t });
    assert.equal(s.admit('10.0.0.1').ok, true);    // held: no release() yet — still streaming
    t += 3600 * 1000;                              // an hour later
    assert.equal(s.admit('10.0.0.2').ok, false, 'streaming holder still owns the seat');
    s.release('10.0.0.1');
    t += 601 * 1000;
    assert.equal(s.admit('10.0.0.2').ok, true, 'released + idle → reclaimed');
});

test('seats: only generation POSTs are gated — every route LiteLLM generates on (plan 0.2)', () => {
    for (const p of ['/v1/chat/completions', '/v1/chat/completions?x=1', '/chat/completions', '/v1/completions', '/completions',
        '/v1/chat/completions/', '/engines/m/chat/completions', '/openai/deployments/m/completions',
        '/v1/responses', '/responses', '/openai/v1/responses', '/v1/responses/compact', '/v1/messages',
        '/v1beta/models/m:generateContent', '/v1beta/models/m:streamGenerateContent', '/models/m:generateContent', '/v1beta/interactions',
        '/v1/chat%2Fcompletions', '/v1/%63hat/completions', '/v1/%zz']) {   // uvicorn routes on the DECODED path; undecodable → gated
        assert.equal(seatsMod.isGated('POST', p), true, p);
    }
    for (const p of ['/v1/models', '/v1/embeddings', '/v1/messages/count_tokens', '/v1/threads/t/messages', '/v1/responses/r/cancel', '/utils/token_counter']) {
        assert.equal(seatsMod.isGated('POST', p), false, p);
    }
    assert.equal(seatsMod.isGated('GET', '/v1/chat/completions'), false);
    assert.equal(seatsMod.isGated('GET', '/v1/models'), false);
});

// The routes the gate forwards at all (pre-release review 2026-10-07): LiteLLM's pass-through routes
// reached vLLM with no seat, and a decoded '..', '?' or '#' re-aimed them.
const GATE_ALLOWED = [
    ['POST', '/v1/chat/completions'], ['POST', '/chat/completions'], ['POST', '/v1/completions'], ['POST', '/completions'],
    ['POST', '/v1/chat/completions?x=1'], ['POST', '/v1/chat/completions/'], ['POST', '/v1/chat%2Fcompletions'],
    ['POST', '/engines/m/chat/completions'], ['POST', '/engines/m/completions'], ['POST', '/openai/deployments/m/chat/completions'],
    ['POST', '/openai/deployments/m/completions'], ['POST', '/v1/responses'], ['POST', '/responses'], ['POST', '/openai/v1/responses'],
    ['POST', '/v1/responses/compact'], ['POST', '/v1/messages'], ['POST', '/v1beta/models/m:generateContent'],
    ['POST', '/v1beta/models/m:streamGenerateContent?alt=sse'], ['POST', '/models/m:generateContent'], ['POST', '/v1beta/interactions'],
    ['POST', '/interactions'], ['GET', '/v1/models'], ['GET', '/models'], ['GET', '/v1/models/gemma4:12b'],
    ['GET', '/model_group/info'], ['GET', '/health/liveliness'], ['OPTIONS', '/v1/chat/completions'], ['OPTIONS', '/v1/models'],
];
const GATE_REFUSED = [
    ['POST', '/vllm/../invocations', 400], ['POST', '/vllm/%2E%2E/x', 400], ['POST', '/v1/%2e%2e/invocations', 400],
    ['POST', '/vllm/chat/completions%3Fx', 400], ['POST', '/azure/chat/completions%23/assistant', 400],
    ['POST', '/azure_ai/x%23/assistant', 400], ['POST', '/azure/chat/completions%3F/assistant', 400],
    ['GET', '/v1/models%00', 400], ['POST', '/v1/%zz', 400],
    ['POST', '/vllm/chat/completions', 404], ['POST', '/vllm/messages', 404], ['POST', '/vllm/invocations', 404],
    ['POST', '/azure/chat/completions', 404], ['POST', '/anthropic/v1/messages', 404], ['POST', '/openai/v1/chat/completions', 404],
    ['POST', '/cursor/chat/completions', 404], ['POST', '/queue/chat/completions', 404], ['POST', '/bedrock/model/m/invoke', 404],
    ['GET', '/health', 404], ['GET', '/health/readiness', 404], ['POST', '/v1/embeddings', 404], ['POST', '/v1/messages/count_tokens', 404],
    ['POST', '/key/generate', 404], ['GET', '/model/info', 404], ['GET', '/ui', 404], ['GET', '/', 404], ['POST', '/v1/models', 404],
    ['GET', '/v1/chat/completions', 404], ['OPTIONS', '/vllm/chat/completions', 404], ['POST', '/tokenize', 404], ['POST', '/invocations', 404],
    // LiteLLM's advisories after the pinned 1.106.9 (TOOL_UPDATES_2026-11-26): their routes never pass the gate.
    ['GET', '/spend/tags', 404], ['GET', '/global/activity/cache_hits', 404], ['GET', '/key/info', 404],
    ['POST', '/team/update', 404], ['GET', '/sso/key/generate', 404],
];

test('seat gate: forwards only the routes the farm serves; LiteLLM\'s pass-through routes and re-aimed paths never reach it, nor a seat (review 2026-10-07)', async () => {
    for (const [m, p] of GATE_ALLOWED) assert.equal(seatsMod.refusal(m, p), 0, `${m} ${p}`);
    for (const [m, p, code] of GATE_REFUSED) assert.equal(seatsMod.refusal(m, p), code, `${m} ${p}`);
    // Every generation route the gate lets through takes a seat: the allowlist never opens an unseated way in.
    for (const [m, p] of GATE_ALLOWED) if (m === 'POST') assert.equal(seatsMod.isGated(m, p), true, `${m} ${p} is seated`);

    const http = require('http');
    const reached = [];
    const upstream = http.createServer((req, res) => { reached.push(`${req.method} ${req.url}`); req.resume(); res.writeHead(200, { 'content-type': 'application/json' }); res.end('{}'); });
    await new Promise((r) => upstream.listen(0, '127.0.0.1', r));
    let admits = 0;
    const real = seatsMod.createSeats({ capacity: () => 1, idleReleaseSec: () => 900 });
    const seats = { ...real, admit: (ip) => { admits++; return real.admit(ip); } };
    const gate = await seatsMod.startSeatGate({ host: '127.0.0.1', port: 0, upstreamPort: upstream.address().port, seats, idleReleaseSec: () => 900 });
    const send = (method, p) => new Promise((resolve, reject) => {
        const req = http.request({ host: '127.0.0.1', port: gate.address().port, method, path: p, headers: { 'content-type': 'application/json', origin: 'null' } }, (res) => {
            let buf = ''; res.on('data', (c) => { buf += c; }); res.on('end', () => resolve({ status: res.statusCode, headers: res.headers, body: buf }));
        });
        req.on('error', reject);
        req.end(method === 'POST' ? '{"model":"assistant","messages":[]}' : undefined);
    });
    try {
        for (const [m, p, code] of GATE_REFUSED) {
            const r = await send(m, p);
            assert.equal(r.status, code, `${m} ${p}`);
            assert.equal(r.headers['access-control-allow-origin'], '*', 'a page on another origin can read why');
            assert.equal(JSON.parse(r.body).error.code, code === 400 ? 'lol_bad_path' : 'lol_not_found');
        }
        assert.deepEqual(reached, [], 'nothing refused reached LiteLLM');
        assert.equal(admits, 0, 'and none asked for a seat');
        assert.equal(real.view().length, 0, 'no seat is held');
        for (const [m, p] of GATE_ALLOWED) assert.equal((await send(m, p)).status, 200, `${m} ${p}`);
        assert.deepEqual(reached, GATE_ALLOWED.map(([m, p]) => `${m} ${p}`), 'every allowed route reaches it, its path untouched');
        assert.equal(admits, GATE_ALLOWED.filter(([m]) => m === 'POST').length, 'each generation through a seat, nothing else');
    } finally {
        gate.close();
        upstream.close();
    }
});

test('seat gate: a picture, sound, video or file named by an address never reaches an engine, nor a seat (review 2026-12-21 M5, every engine: the owner, 2026-12-22); one sent inside the request passes whole, and the reply still streams', async () => {
    const R = (b) => seatsMod.bodyRefusal(Buffer.from(typeof b === 'string' ? b : JSON.stringify(b)));
    const web = 'https://example.com/a.png';
    const user = (...content) => ({ model: 'assistant', messages: [{ role: 'user', content }] });
    const named = [
        user({ type: 'text', text: 'what is it?' }, { type: 'image_url', image_url: { url: web } }),   // OpenAI chat
        user({ type: 'image_url', image_url: web }),                                                    // its short form
        user({ type: 'image_url', image_url: { url: '  HTTP://10.0.0.1/x.png' } }),
        user({ type: 'image_url', image_url: { url: 'file:///etc/passwd' } }),
        user({ type: 'image_url', image_url: { url: '/etc/passwd' } }),
        user({ type: 'video_url', video_url: { url: web } }),
        user({ type: 'audio_url', audio_url: { url: web } }),
        user({ type: 'file', file: { file_id: 'https://example.com/a.pdf' } }),
        user({ type: 'file', file: { file_url: web } }),
        { model: 'assistant', input: [{ role: 'user', content: [{ type: 'input_image', image_url: web }] }] },   // responses
        { model: 'assistant', input: [{ role: 'user', content: [{ type: 'input_file', file_url: web }] }] },
        user({ type: 'image', source: { type: 'url', url: web } }),                                     // Anthropic
        user({ type: 'tool_result', tool_use_id: 't1', content: [{ type: 'document', source: { type: 'url', url: web } }] }),
        user({ type: 'image', source: { path: 'C:\\Users\\x\\a.png' } }),                                   // Strata's server opens a file of this computer
        user({ type: 'image', source: { type: 'file', url: 'file:///C:/a.png' } }),
        { contents: [{ role: 'user', parts: [{ fileData: { fileUri: web, mimeType: 'image/png' } }] }] },  // Google
        { contents: [{ role: 'user', parts: [{ file_data: { file_uri: web, mime_type: 'image/png' } }] }] },
        '{"model":"assistant","messages":[{"role":"user","content":[{"type":"image_url","image\\u005furl":{"url":"https://example.com/a.png"}}]}]}',
    ];
    for (const b of named) assert.equal((R(b) || {}).code, 'lol_remote_media', JSON.stringify(b).slice(0, 140));
    const png = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';
    const fine = [
        user({ type: 'text', text: `look at ${web}` }, { type: 'image_url', image_url: { url: png, detail: 'auto' } }),
        user({ type: 'image_url', image_url: ` ${png}` }),
        { model: 'assistant', input: [{ role: 'user', content: [{ type: 'input_image', image_url: png }] }] },
        user({ type: 'image', source: { type: 'base64', media_type: 'image/png', data: 'iVBORw0KGgo=' } }),
        user({ type: 'file', file: { file_data: 'data:application/pdf;base64,JVBERi0=', filename: 'a.pdf' } }),
        user({ type: 'file', file: { file_id: 'file-abc123' } }),
        { contents: [{ role: 'user', parts: [{ inline_data: { mime_type: 'image/png', data: 'iVBORw0KGgo=' } }] }] },
        // A tool that takes an address, and a call to it: words, not something the engine fetches.
        { model: 'assistant', messages: [{ role: 'assistant', content: null, tool_calls: [{ id: 'c', type: 'function', function: { name: 'open', arguments: `{"url":"${web}","image_url":"${web}"}` } }] }],
            tools: [{ type: 'function', function: { name: 'open', parameters: { type: 'object', properties: { url: { type: 'string' }, image_url: { type: 'string', description: 'an address' }, type: { type: 'string' } } } } }] },
        '',
    ];
    for (const b of fine) assert.equal(R(b), null, JSON.stringify(b).slice(0, 140));
    assert.equal(R('{"model":"assistant","temperature":NaN}').code, 'lol_bad_body', 'what this gate cannot parse does not go on');
    assert.equal(R('not json').code, 'lol_bad_body');
    let deep = { type: 'text', text: 'x' }; for (let i = 0; i < 150; i++) deep = [deep];
    assert.equal(R({ model: 'assistant', messages: [{ role: 'user', content: deep }] }).code, 'lol_bad_body', 'past what is read: refused');

    const http = require('http');
    const zlib = require('zlib');
    const reached = [];
    const upstream = http.createServer((req, res) => {
        const parts = []; req.on('data', (c) => parts.push(c));
        req.on('end', () => {
            const body = Buffer.concat(parts);
            reached.push({ line: `${req.method} ${req.url}`, len: body.length, sha: require('crypto').createHash('sha256').update(body).digest('hex'), cl: req.headers['content-length'] || null, te: req.headers['transfer-encoding'] || null });
            if (req.method === 'GET') { res.writeHead(200, { 'content-type': 'application/json' }); return res.end('{"data":[]}'); }
            res.writeHead(200, { 'content-type': 'text/event-stream' });
            res.write('data: {"one":1}\n\n');
            setTimeout(() => { res.write('data: {"two":2}\n\n'); res.end('data: [DONE]\n\n'); }, 300);
        });
    });
    await new Promise((r) => upstream.listen(0, '127.0.0.1', r));
    let admits = 0;
    const real = seatsMod.createSeats({ capacity: () => 2, idleReleaseSec: () => 900 });
    const seats = { ...real, admit: (ip) => { admits++; return real.admit(ip); } };
    const gate = await seatsMod.startSeatGate({ host: '127.0.0.1', port: 0, upstreamPort: upstream.address().port, seats, idleReleaseSec: () => 900 });
    // chunks: the body in pieces with no length (chunked), as a streaming client sends it; headers: extra ones.
    const send = (method, p, chunks, headers = {}) => new Promise((resolve, reject) => {
        const t0 = Date.now(); const events = [];
        const req = http.request({ host: '127.0.0.1', port: gate.address().port, method, path: p, headers: { 'content-type': 'application/json', ...headers } }, (res) => {
            let buf = ''; res.on('data', (c) => { buf += c; events.push(Date.now() - t0); }); res.on('end', () => resolve({ status: res.statusCode, body: buf, events }));
        });
        req.on('error', reject);
        for (const c of chunks || []) req.write(c);
        req.end();
    });
    const code = (r) => { try { return JSON.parse(r.body).error.code; } catch { return null; } };
    try {
        const r1 = await send('POST', '/v1/chat/completions', [JSON.stringify(named[0])]);
        assert.equal(r1.status, 400); assert.equal(code(r1), 'lol_remote_media');
        assert.match(JSON.parse(r1.body).error.message, /does not fetch .* from an address/);
        const r2 = await send('POST', '/v1/messages', [JSON.stringify(named[11])]);
        assert.equal(code(r2), 'lol_remote_media', 'Anthropic\'s route too');
        const gz = zlib.gzipSync(JSON.stringify(named[0]));
        const r3 = await send('POST', '/v1/chat/completions', [gz], { 'content-encoding': 'gzip' });
        assert.equal(r3.status, 415, 'a coded body is not read, so it does not go on');
        const r4 = await new Promise((resolve) => {
            const req = http.request({ host: '127.0.0.1', port: gate.address().port, method: 'POST', path: '/v1/chat/completions', headers: { 'content-type': 'application/json', 'content-length': String(seatsMod.MAX_BODY + 1) } }, (res) => { res.resume(); res.on('end', () => resolve(res.statusCode)); });
            req.on('error', () => resolve('reset'));
            req.write('{');   // the rest never comes: answered on the length alone
        });
        assert.equal(r4, 413);
        assert.deepEqual(reached, [], 'nothing refused reached LiteLLM');
        assert.equal(admits, 0, 'and none asked for a seat');
        // A picture of 20 MB inside the request, sent in pieces with no length: it arrives whole, with its length,
        // through one seat, and the reply streams (its first part before its end).
        const big = JSON.stringify(user({ type: 'text', text: 'what is it?' }, { type: 'image_url', image_url: { url: `data:image/png;base64,${'A'.repeat(20 * 1024 * 1024)}` } }));
        const pieces = []; for (let i = 0; i < big.length; i += 1 << 20) pieces.push(big.slice(i, i + (1 << 20)));
        const r5 = await send('POST', '/v1/chat/completions', pieces);
        assert.equal(r5.status, 200);
        assert.match(r5.body, /"one"[\s\S]*"two"[\s\S]*\[DONE\]/);
        assert.ok(r5.events.length >= 2 && r5.events[r5.events.length - 1] - r5.events[0] >= 200, `the reply came in parts, not at its end: ${JSON.stringify(r5.events)}`);
        assert.equal(reached.length, 1);
        assert.equal(reached[0].len, Buffer.byteLength(big));
        assert.equal(reached[0].sha, require('crypto').createHash('sha256').update(big).digest('hex'), 'byte for byte');
        assert.equal(reached[0].cl, String(Buffer.byteLength(big)), 'sent with its length');
        assert.equal(reached[0].te, null);
        assert.equal(admits, 1, 'one seat for it');
        assert.equal(real.view()[0].inFlight, 0, 'given back when the reply ended');
        const r6 = await send('POST', '/v1/chat/completions', []);
        assert.equal(r6.status, 200, 'an empty body goes on (nothing in it to fetch): LiteLLM answers it');
        assert.equal((await send('GET', '/v1/models')).status, 200, 'the model list is not read');
    } finally {
        gate.close();
        upstream.close();
    }
});

test('seat gate: what it reads at once is capped across requests (a 503 to wait), and every way a read ends gives its bytes back (night n° 44, before farm-v0.0.69)', async () => {
    assert.equal(seatsMod.MAX_BUFFERED, 1024 * 1024 * 1024, 'a class of photo-heavy chats fits (about 30 × 20 MB)');
    const http = require('http');
    let reached = 0;
    const upstream = http.createServer((req, res) => { req.resume(); req.on('end', () => { reached++; res.writeHead(200, { 'content-type': 'application/json' }); res.end('{}'); }); });
    await new Promise((r) => upstream.listen(0, '127.0.0.1', r));
    const seats = seatsMod.createSeats({ capacity: () => 8, idleReleaseSec: () => 900 });
    const gate = await seatsMod.startSeatGate({ host: '127.0.0.1', port: 0, upstreamPort: upstream.address().port, seats, idleReleaseSec: () => 900, maxBuffered: 100_000 });
    const body = (n) => { const head = '{"model":"assistant","messages":[{"role":"user","content":"'; const tail = '"}]}'; return head + 'x'.repeat(n - head.length - tail.length) + tail; };
    // A request whose body comes in two parts; `go` sends the rest, `cut` drops the connection.
    const open = (n, first) => {
        const b = body(n); let done;
        const answered = new Promise((resolve) => { done = resolve; });
        const req = http.request({ host: '127.0.0.1', port: gate.address().port, method: 'POST', path: '/v1/chat/completions', headers: { 'content-type': 'application/json', 'content-length': String(n) } }, (res) => {
            let t = ''; res.on('data', (c) => { t += c; }); res.on('end', () => done({ status: res.statusCode, code: (() => { try { return JSON.parse(t).error.code; } catch { return null; } })(), retry: res.headers['retry-after'] }));
        });
        req.on('error', () => done({ status: 'reset' }));
        req.write(b.slice(0, first));
        return { answered, go: () => req.end(b.slice(first)), cut: () => req.destroy() };
    };
    const tick = () => new Promise((r) => setTimeout(r, 150));
    try {
        const a = open(80_000, 60_000); await tick();               // 60 KB read and held
        const b = open(50_000, 10); const rb = await b.answered;    // 60 + 50 > 100 KB: told to wait, not read
        assert.deepEqual([rb.status, rb.code, rb.retry], [503, 'lol_busy_reading', '5']);
        a.go(); assert.equal((await a.answered).status, 200, 'the one being read goes on');
        const c = open(50_000, 50_000); c.go(); assert.equal((await c.answered).status, 200, 'its bytes were given back once sent');
        const d = open(80_000, 60_000); await tick(); d.cut(); await d.answered; await tick();
        const e = open(50_000, 50_000); e.go(); assert.equal((await e.answered).status, 200, 'an upload cut short gives its bytes back');
        const f = open(70_000, 10); await tick();                    // no length check can stop it (70 < 100) …
        const g = open(90_000, 10);                                  // … but two at once cannot both be read
        assert.equal((await g.answered).status, 503);
        f.go(); assert.equal((await f.answered).status, 200);
        // No length said (chunked): counted as it comes, and refused once past the ceiling.
        const chunked = await new Promise((resolve) => {
            const req = http.request({ host: '127.0.0.1', port: gate.address().port, method: 'POST', path: '/v1/chat/completions', headers: { 'content-type': 'application/json' } }, (res) => { res.resume(); res.on('end', () => resolve(res.statusCode)); });
            req.on('error', () => resolve('reset'));
            req.write('{"model":"assistant","messages":[{"role":"user","content":"' + 'x'.repeat(60_000));
            setTimeout(() => { req.write('x'.repeat(60_000)); }, 100);
        });
        assert.equal(chunked, 503);
        const after = open(50_000, 50_000); after.go(); assert.equal((await after.answered).status, 200, 'and its bytes given back');
        assert.equal(reached, 5, 'nothing refused reached LiteLLM');
    } finally {
        gate.close();
        upstream.close();
    }
});

test('seat gate: one computer cannot fill the reading ceiling alone, and a body that stops arriving is dropped (review 2026-12-24 M4)', async () => {
    // The review's proof (scratchpad n45/proofs/p5-gate.cjs): eight connections declaring 128 MB each and sending nothing
    // filled the 1 GiB ceiling, and every other person's chat was refused until Node's requestTimeout (300 s).
    assert.deepEqual([seatsMod.MAX_PER_ADDRESS, seatsMod.READ_IDLE_MS], [2 * seatsMod.MAX_BODY, 10_000]);
    const http = require('http'); const net = require('net');
    let reached = 0;
    const upstream = http.createServer((req, res) => { req.resume(); req.on('end', () => { reached++; res.writeHead(200, { 'content-type': 'application/json' }); res.end('{}'); }); });
    await new Promise((r) => upstream.listen(0, '127.0.0.1', r));
    const seats = seatsMod.createSeats({ capacity: () => 16, idleReleaseSec: () => 900 });
    const gate = await seatsMod.startSeatGate({ host: '127.0.0.1', port: 0, upstreamPort: upstream.address().port, seats, idleReleaseSec: () => 900, maxBuffered: 100_000, maxPerAddress: 50_000, readIdleMs: 400 });
    const port = gate.address().port;
    const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
    const body = (n) => { const head = '{"model":"assistant","messages":[{"role":"user","content":"'; const tail = '"}]}'; return head + 'x'.repeat(Math.max(0, n - head.length - tail.length)) + tail; };
    /** One request from `from`, its body in `parts` sent `gapMs` apart → {status, code}. */
    const ask = (from, n, parts = 1, gapMs = 0) => new Promise((resolve) => {
        const b = body(n);
        const req = http.request({ host: '127.0.0.1', port, localAddress: from, method: 'POST', path: '/v1/chat/completions', headers: { 'content-type': 'application/json', 'content-length': String(Buffer.byteLength(b)) } }, (res) => {
            let t = ''; res.on('data', (c) => { t += c; }); res.on('end', () => resolve({ status: res.statusCode, code: (() => { try { return JSON.parse(t).error.code; } catch { return null; } })(), message: (() => { try { return JSON.parse(t).error.message; } catch { return ''; } })() }));
        });
        req.on('error', () => resolve({ status: 'reset' }));
        const step = Math.ceil(b.length / parts);
        (async () => { for (let i = 0; i < parts; i++) { req.write(b.slice(i * step, (i + 1) * step)); if (gapMs) await sleep(gapMs); } req.end(); })();
    });
    /** A connection that declares `n` bytes and sends one: what it is answered, as raw text. */
    const idleUpload = async (n) => {
        const sock = net.connect({ port, host: '127.0.0.1', localAddress: '127.0.0.1' });
        await new Promise((r) => sock.once('connect', r));
        let got = ''; sock.on('data', (d) => { got += d; }); sock.on('error', () => {});
        sock.write(`POST /v1/chat/completions HTTP/1.1\r\nHost: x\r\nContent-Type: application/json\r\nContent-Length: ${n}\r\n\r\n{`);
        return { sock, text: () => got };
    };
    try {
        const held = await idleUpload(40_000);                   // 40 KB of 127.0.0.1's 50 KB share, reserved
        const more = [await idleUpload(40_000), await idleUpload(40_000)];
        await sleep(100);
        for (const m of more) assert.match(m.text(), /^HTTP\/1\.1 503[\s\S]*This computer is already sending the farm other large requests/, 'a second one from the same computer waits');
        const other = await ask('127.0.0.7', 2000);
        assert.deepEqual([other.status], [200], 'another person\'s chat goes on: the ceiling was not filled by one computer');
        await sleep(600);                                           // past the 400 ms with nothing arriving
        assert.match(held.text(), /^HTTP\/1\.1 408[\s\S]*lol_body_stalled/, 'the stalled body is dropped, said so');
        assert.equal((await ask('127.0.0.1', 30_000)).status, 200, '… and its share given back: the same computer sends again');
        assert.equal((await ask('127.0.0.1', 30_000, 6, 150)).status, 200, 'a slow upload that keeps arriving is not cut (six parts 150 ms apart)');
        const many = await Promise.all(['127.0.0.10', '127.0.0.11', '127.0.0.12', '127.0.0.13'].map((a) => ask(a, 20_000, 2, 100)));
        assert.deepEqual(many.map((r) => r.status), [200, 200, 200, 200], 'four people sending 20 KB each at once: all read');
        for (const m of [held, ...more]) m.sock.destroy();
        assert.equal(reached, 7, 'nothing refused or dropped reached LiteLLM');
    } finally {
        gate.close();
        upstream.close();
    }
});

test('seat gate names every id with its real model and checkpoint (the owner, 2026-12-18), the id kept as set', () => {
    const { ConfigSchema } = require('../src/config');
    const { gateNames } = require('../src/snapshot');
    const lit = require('../src/litellm');
    const cfg = (o) => ConfigSchema.parse({ models: [{ id: 'gemma4:26b', default: true }], ...o });
    const vllm = { enabled: true, root: '/x', model: 'qwen3.6-35b-a3b' };
    assert.deepEqual(gateNames(cfg({ vllm })), { assistant: 'Qwen3.6 35B-A3B · NVFP4' }, 'vLLM not renamed: the model behind assistant');
    // A typed name no longer hides the model (spark-59f9 served Qwen4 as "nemotron", 2026-12-18): the id stays, chats
    // are bound to it, and the menu shows the model.
    assert.deepEqual(gateNames(cfg({ vllm: { ...vllm, alias: 'Studio Assistant' } })), { 'Studio Assistant': 'Qwen3.6 35B-A3B · NVFP4' }, 'vLLM renamed: the model behind it');
    assert.deepEqual(gateNames(cfg({ modelAlias: 'tutor' })), { tutor: 'gemma4:26b' }, 'Ollama named tutor: its tag');
    assert.deepEqual(gateNames(cfg({ external: { enabled: true, alias: 'nemotron', basalt: { root: '/b', pack: '/m/Qwen4-35B-A3B-NVFP4.basalt' } } })), { nemotron: 'Qwen4-35B-A3B-NVFP4 · Basalt' }, 'Basalt under an old name: the pack');
    assert.deepEqual(gateNames(cfg({})), {}, 'Ollama not named: the id is the model');
    assert.deepEqual(gateNames(cfg({ llamacpp: { enabled: true, model: 'https://h/x/Qwen3-8B-Q4_K_M.gguf' } })), { assistant: 'Qwen3-8B-Q4_K_M' }, 'llama.cpp not renamed');
    const fell = cfg({ vllm });
    lit.engineFallback(fell, 'vllm');
    assert.deepEqual(gateNames(fell), { assistant: 'gemma4:26b' }, 'Ollama standing in for vLLM serves assistant: named');
});

test('lol up gives the seat gate it starts those names, read at each list (VIBE_REDESIGN_PLAN A2; night n° 49: the line undone, no test failed)', () => {
    const up = fs.readFileSync(path.join(__dirname, '..', 'src', 'commands', 'up.js'), 'utf8');
    assert.equal((up.match(/await startSeatGate\(\{/g) || []).length, 1, 'one gate');
    assert.ok(/await startSeatGate\(\{[\s\S]{0,2000}?\n\s*names: \(\) => gateNames\(config\),/.test(up), 'started with gateNames: Open WebUI\'s picker shows each model by name');
});

test('seat gate: a chat without thinking on Qwen4 with Basalt or Ollama gets calmer settings; no other request, model or engine does (RESULTS 2026-12-30)', async () => {
    const { noThinkSampling } = require('../src/basaltSetup');
    const calm = { temperature: 0.7, top_p: 0.8, presence_penalty: 1 };
    // Where it was measured: both Qwen4 packs. Glimmer and Mistral on Basalt, and a server the farm does not run: not.
    for (const pack of ['/m/Qwen4-35B-A3B-MXFP8.basalt', 'F:\\m\\Qwen4-35B-A3B-NVFP4.basalt']) assert.deepEqual(noThinkSampling({ basalt: { pack } }), calm, pack);
    for (const m of require('../src/basaltSetup').LIBRARY.filter((x) => x.id !== 'qwen4-35b-a3b')) assert.equal(noThinkSampling({ basalt: { pack: `/m/${m.packs[0].file}` } }), null, m.id);
    assert.equal(noThinkSampling({ basalt: null, model: 'Qwen4-35B-A3B' }), null);
    // By the name asked for: Ollama can serve several models at once, and only its own Qwen4 was measured.
    const farmOf = (over) => ({ ...defaultConfig(), ...over });
    const lit = require('../src/litellm');
    const ollama = farmOf({ modelAlias: 'assistant', models: [{ id: 'qwen4:35b-a3b', default: true }, { id: 'gemma4:26b' }, { id: 'qwen4:35b-a3b-q8_0', alias: 'big' }, { id: 'someone/qwen4:35b-a3b' }] });
    assert.deepEqual(lit.noThinkSampling(ollama), { assistant: calm, big: calm });
    assert.equal(lit.noThinkSampling(farmOf({ models: [{ id: 'gemma4:26b', default: true }] })), null);
    assert.equal(lit.noThinkSampling({ ...ollama, llamacpp: { ...ollama.llamacpp, enabled: true } }), null, 'llama.cpp: not measured');
    const ext = (over) => farmOf({ external: { ...defaultConfig().external, enabled: true, alias: 'nemotron', ...over } });
    assert.deepEqual(lit.noThinkSampling(ext({ basalt: { root: '/b', pack: '/m/Qwen4-35B-A3B-MXFP8.basalt' } })), { nemotron: calm }, 'Basalt, under the name it serves');
    assert.equal(lit.noThinkSampling(ext({ basalt: null, model: 'Qwen4-35B-A3B' })), null, 'a server the farm does not run');
    // LiteLLM drops the presence penalty on its way to Ollama unless the route lets it through.
    const routes = lit.buildLitellmConfig(ollama).model_list.map((r) => [r.model_name, r.litellm_params.allowed_openai_params || null]);
    assert.deepEqual(routes, [['assistant', ['presence_penalty']], ['gemma4:26b', null], ['big', ['presence_penalty']], ['someone/qwen4:35b-a3b', null]]);
    const up = fs.readFileSync(path.join(__dirname, '..', 'src', 'commands', 'up.js'), 'utf8');
    assert.ok(/await startSeatGate\(\{[\s\S]{0,2500}?\n\s*sampling: \(\) => noThinkSampling\(config\),/.test(up), 'lol up gives it to the gate, read at each request');

    const http = require('http');
    let got = null;
    const upstream = http.createServer((req, res) => { const b = []; req.on('data', (c) => b.push(c)); req.on('end', () => { got = { text: Buffer.concat(b).toString('utf8'), length: req.headers['content-length'] }; res.writeHead(200, { 'content-type': 'application/json' }); res.end('{}'); }); });
    await new Promise((r) => upstream.listen(0, '127.0.0.1', r));
    let sampling = { assistant: calm };
    const seats = seatsMod.createSeats({ capacity: () => 1, idleReleaseSec: () => 900 });
    const gate = await seatsMod.startSeatGate({ host: '127.0.0.1', port: 0, upstreamPort: upstream.address().port, seats, idleReleaseSec: () => 900, sampling: () => sampling });
    const send = async (text, route = '/v1/chat/completions') => {
        got = null;
        const r = await fetch(`http://127.0.0.1:${gate.address().port}${route}`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: text });
        assert.equal(r.status, 200);
        assert.equal(Number(got.length), Buffer.byteLength(got.text), 'its length follows');
        return got.text;
    };
    try {
        const off = { model: 'assistant', messages: [{ role: 'user', content: 'Écris } une affiche' }], chat_template_kwargs: { enable_thinking: false } };
        const text = `${JSON.stringify(off)}\n`;
        const out = await send(text);
        assert.deepEqual(JSON.parse(out), { ...off, ...calm }, 'added, the rest as it came');
        assert.ok(out.startsWith(text.trimEnd().slice(0, -1)), 'the request is not written again');
        assert.deepEqual(JSON.parse(await send(JSON.stringify({ ...off, temperature: null }))), { ...off, ...calm }, 'a null names nothing');
        // As they came, byte for byte: a request that thinks, one that does not say, one with settings of its own (a zero too).
        for (const body of [{ ...off, chat_template_kwargs: { enable_thinking: true } }, { ...off, chat_template_kwargs: undefined }, { ...off, temperature: 0 }, { ...off, top_p: 0.9 }, { ...off, presence_penalty: 0 }, { ...off, chat_template_kwargs: undefined, messages: [{ role: 'user', content: '"enable_thinking": false' }] }]) {
            assert.equal(await send(JSON.stringify(body)), JSON.stringify(body));
        }
        assert.equal(await send(JSON.stringify(off), '/v1/messages'), JSON.stringify(off), 'another API: not measured');
        for (const model of ['gemma4:26b', 'constructor', undefined]) assert.equal(await send(JSON.stringify({ ...off, model })), JSON.stringify({ ...off, model }), 'another model of the same farm');
        sampling = null;
        assert.equal(await send(text), text, 'another engine or model: nothing');
    } finally { gate.close(); upstream.close(); }
});

test('seat gate: a forced JSON form goes to Glimmer on Basalt 0.10 as words, for every program; another model, engine or request goes as it came (RESULTS 2027-01-01)', async () => {
    const { LIBRARY, formsInWords } = require('../src/basaltSetup');
    const glimmer = LIBRARY.find((m) => m.id === 'muse-glimmer-1.5-30b').packs[0].file;
    assert.equal(formsInWords({ basalt: { root: '/b/basalt-v0.10.0-linux-arm64', pack: `/m/${glimmer}` } }), true);
    assert.equal(formsInWords({ basalt: { root: '/b/basalt-v0.11.0-linux-arm64', pack: `/m/${glimmer}` } }), false, 'Basalt corrected it in v0.11.0');
    for (const m of LIBRARY.filter((x) => x.id !== 'muse-glimmer-1.5-30b')) assert.equal(formsInWords({ basalt: { root: '/b/basalt-v0.10.0-linux-arm64', pack: `/m/${m.packs[0].file}` } }), false, m.id);
    assert.equal(formsInWords({ basalt: null, model: 'Muse-Glimmer-1.5' }), false, 'a server the farm does not run');
    const lit = require('../src/litellm');
    const ext = (over) => ({ ...defaultConfig(), external: { ...defaultConfig().external, enabled: true, alias: 'assistant', ...over } });
    assert.equal(lit.formsInWords(ext({ basalt: { root: '/b/basalt-v0.10.0-linux-arm64', pack: `/m/${glimmer}` } })), 'assistant');
    assert.equal(lit.formsInWords(defaultConfig()), null);
    const up = fs.readFileSync(path.join(__dirname, '..', 'src', 'commands', 'up.js'), 'utf8');
    assert.ok(/await startSeatGate\(\{[\s\S]{0,2800}?\n\s*inWords: \(\) => formsInWords\(config\),/.test(up), 'lol up gives it to the gate, read at each request');

    const schema = { type: 'object', properties: { keep: { type: 'boolean' } }, required: ['keep'] };
    const held = { model: 'assistant', messages: [{ role: 'system', content: 'Judge.' }, { role: 'user', content: 'une pomme }' }], response_format: { type: 'json_schema', json_schema: { name: 'x', strict: true, schema } } };
    const go = (body, name = 'assistant', route = '/v1/chat/completions') => seatsMod.formToWords(route, Buffer.from(typeof body === 'string' ? body : JSON.stringify(body)), name).toString('utf8');
    const out = JSON.parse(go(held));
    assert.equal(out.response_format, undefined);
    assert.equal(out.messages.length, 2);
    assert.match(out.messages[0].content, /^Judge\.\n\nAnswer with JSON only/);
    assert.ok(out.messages[0].content.includes(JSON.stringify(schema)), 'the model reads the schema');
    assert.deepEqual(out.messages[1], held.messages[1]);
    const alone = JSON.parse(go({ ...held, messages: [held.messages[1]], response_format: { type: 'json_object' } }));
    assert.deepEqual(alone.messages.map((m) => m.role), ['system', 'user'], 'no system message: one is added');
    assert.match(alone.messages[0].content, /one JSON object/);
    const parts = JSON.parse(go({ ...held, messages: [{ role: 'system', content: [{ type: 'text', text: 'Judge.' }] }, held.messages[1]] }));
    assert.deepEqual(parts.messages[0].content.map((p) => p.type), ['text', 'text']);
    // Found by a review (2027-01-01): the schema beside json_object was dropped, and instructions under the newer role got a second system message in front.
    assert.ok(JSON.parse(go({ ...held, response_format: { type: 'json_object', schema } })).messages[0].content.includes(JSON.stringify(schema)), 'the schema, where llama.cpp\'s clients write it');
    const newer = JSON.parse(go({ ...held, messages: [{ role: 'developer', content: 'Judge.' }, held.messages[1]] }));
    assert.deepEqual(newer.messages.map((m) => m.role), ['developer', 'user']); assert.match(newer.messages[0].content, /^Judge\.\n\nAnswer with JSON only/);
    assert.match(JSON.parse(go({ ...held, messages: [{ role: 'system', content: null }, held.messages[1]] })).messages[0].content, /^Answer with JSON only/);
    // As they came, byte for byte.
    const plain = { model: 'assistant', messages: [{ role: 'user', content: '"response_format": 1' }] };
    for (const [b, name, route] of [[held, null], [held, 'other'], [held, 'assistant', '/v1/messages'], [plain], [{ ...held, response_format: { type: 'text' } }], [{ ...held, messages: 'x' }], [{ ...held, response_format: null }]]) {
        assert.equal(go(b, name === undefined ? 'assistant' : name, route), JSON.stringify(b));
    }

    const http = require('http');
    let got = null;
    const upstream = http.createServer((req, res) => { const b = []; req.on('data', (c) => b.push(c)); req.on('end', () => { got = { text: Buffer.concat(b).toString('utf8'), length: req.headers['content-length'] }; res.writeHead(200, { 'content-type': 'application/json' }); res.end('{}'); }); });
    await new Promise((r) => upstream.listen(0, '127.0.0.1', r));
    const seats = seatsMod.createSeats({ capacity: () => 1, idleReleaseSec: () => 900 });
    const gate = await seatsMod.startSeatGate({ host: '127.0.0.1', port: 0, upstreamPort: upstream.address().port, seats, idleReleaseSec: () => 900, inWords: () => 'assistant' });
    try {
        const r = await fetch(`http://127.0.0.1:${gate.address().port}/v1/chat/completions`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(held) });
        assert.equal(r.status, 200);
        assert.equal(Number(got.length), Buffer.byteLength(got.text), 'its length follows');
        assert.deepEqual(JSON.parse(got.text), out);
    } finally { gate.close(); upstream.close(); }
});

test('seat gate: the model list names each model (VIBE_REDESIGN_PLAN A2: Open WebUI shows `name`); nothing else is rewritten', async () => {
    const names = { assistant: 'Qwen3.6 35B-A3B · NVFP4' };
    const list = '{"object":"list","data":[{"id":"assistant","object":"model"},{"id":"other","object":"model"},{"id":"named","name":"Kept","object":"model"}]}';
    assert.deepEqual(JSON.parse(seatsMod.nameModels(list, names)).data.map((m) => m.name || null), ['Qwen3.6 35B-A3B · NVFP4', null, 'Kept']);
    assert.equal(seatsMod.nameModels('not json', names), null);
    assert.equal(seatsMod.nameModels('{"data":"x"}', names), null);
    assert.equal(seatsMod.nameModels(list, null), null);
    assert.equal(seatsMod.nameModels(list, { other: 'other' }), null, 'a name equal to its id changes nothing');
    assert.equal(seatsMod.nameModels('{"data":[{"id":"__proto__"}]}', {}), null, 'an id is looked up as the map\'s own key only');

    const http = require('http');
    const seen = [];
    const upstream = http.createServer((req, res) => {
        seen.push({ line: `${req.method} ${req.url}`, enc: req.headers['accept-encoding'] || null });
        req.resume();
        res.writeHead(200, { 'content-type': 'application/json' });
        res.end(/^\/(v1\/)?models\/?$/.test(req.url) ? list : '{"id":"assistant","object":"model"}');
    });
    await new Promise((r) => upstream.listen(0, '127.0.0.1', r));
    const seats = seatsMod.createSeats({ capacity: () => 1, idleReleaseSec: () => 900 });
    const gate = await seatsMod.startSeatGate({ host: '127.0.0.1', port: 0, upstreamPort: upstream.address().port, seats, idleReleaseSec: () => 900, names: () => names });
    const get = (p) => new Promise((resolve, reject) => {
        http.get({ host: '127.0.0.1', port: gate.address().port, path: p, headers: { 'accept-encoding': 'gzip, deflate' } }, (res) => {
            const chunks = []; res.on('data', (c) => chunks.push(c)); res.on('end', () => resolve({ status: res.statusCode, headers: res.headers, body: Buffer.concat(chunks).toString('utf8') }));
        }).on('error', reject);
    });
    try {
        for (const p of ['/v1/models', '/models']) {
            const r = await get(p);
            assert.equal(r.status, 200);
            assert.equal(JSON.parse(r.body).data[0].name, 'Qwen3.6 35B-A3B · NVFP4', `${p} names the alias`);
            assert.equal(Number(r.headers['content-length']), Buffer.byteLength(r.body), 'its length is the new body\'s');
        }
        assert.deepEqual(seen.slice(0, 2).map((s) => s.enc), [null, null], 'the list is asked uncompressed, so it can be read');
        const one = await get('/v1/models/assistant');
        assert.equal(JSON.parse(one.body).name, undefined, 'one model\'s route is passed as it came');
        assert.equal(seen[2].enc, 'gzip, deflate', 'and keeps the client\'s accept-encoding');
    } finally {
        gate.close();
        upstream.close();
    }
});

test('reply meter (OLLAMA_LOAD_SIGNALS_PLAN): text events counted and timed, the reply\'s usage when it has one, the median of three, nothing under 20 events, and it never throws', () => {
    let t = 0;
    const m = seatsMod.createReplyMeter({ now: () => t });
    const ev = (content) => `data: {"choices":[{"delta":{"content":${JSON.stringify(content)}}}]}\n\n`;
    const feed = (r, events, stepMs, extra = '') => {
        let all = '';
        for (let i = 0; i < events; i++) all += ev(`w${i} `);
        all += extra + 'data: [DONE]\n\n';
        // Cut the stream at odd places: an event split across two chunks must count once.
        for (let i = 0; i < all.length; i += 37) {
            const piece = all.slice(i, i + 37);
            if (piece.includes('w')) t += stepMs;
            r.data(Buffer.from(piece));
        }
        r.end();
    };
    assert.equal(m.lastGenTokSec(), null, 'nothing measured yet');
    const r1 = m.reply(); feed(r1, 10, 5); assert.equal(m.lastGenTokSec(), null, 'under 20 events: no rate');
    const r2 = m.reply(); feed(r2, 41, 10); const one = m.lastGenTokSec();
    assert.ok(one > 0, `a rate: ${one}`);
    const r3 = m.reply(); feed(r3, 41, 10, 'data: {"choices":[],"usage":{"prompt_tokens":12,"completion_tokens":81}}\n\n');
    const r4 = m.reply(); feed(r4, 41, 1);   // one fast reply (a first one after a load runs fast)
    const r5 = m.reply(); feed(r5, 41, 10);
    // The last three: r3 counted by its usage (81 tokens over 41 events' time, about 2x), r4 fast (about 10x), r5 (1x).
    // Their median is r3's: the usage path counts, and the fast one is not the number.
    const med = m.lastGenTokSec();
    assert.ok(med > one * 1.5 && med < one * 3, `the median of the last three is the usage-counted reply's: ${med} against ${one}`);
    assert.ok(m.lastActiveTs() != null);
    // An empty delta, a role chunk, and reasoning text: only text counts.
    assert.equal(/"(?:content|reasoning_content|reasoning)":"(?!")/.test('{"delta":{"content":""}}'), false);
    // Never throws, whatever arrives; a stream it does not understand is not measured.
    const bad = seatsMod.createReplyMeter({ now: () => t });
    const rb = bad.reply();
    assert.doesNotThrow(() => { rb.data(null); rb.data(Buffer.alloc(70 * 1024, 120)); rb.data({ toString() { throw new Error('x'); } }); rb.end(); rb.end(); });
    assert.equal(bad.lastGenTokSec(), null);
    const off = seatsMod.createReplyMeter({ active: () => { throw new Error('x'); } });
    assert.equal(off.active(), false, 'an active() that throws turns it off');
});

test('reply meter: a reply that ends in a tool call is timed to its arguments (Ollama sends them in one event at the end; night n° 34)', () => {
    // Measured through a scratch farm on Qwen4 (2026-12-15): 13 text events in 0.22-0.43 s, then the tool call's arguments
    // in one event at 4.30 s, usage 374. Timed on the text alone that is ~1,776 tok/s; the reply ran at 91.
    let t = 0;
    const m = seatsMod.createReplyMeter({ now: () => t });
    const r = m.reply();
    for (let i = 0; i < 30; i++) { t += 10; r.data(Buffer.from(`data: {"choices":[{"delta":{"reasoning_content":"w${i} "}}]}\n\n`)); }
    t += 3000;
    r.data(Buffer.from('data: {"choices":[{"delta":{"tool_calls":[{"index":0,"id":"c1","type":"function","function":{"name":"write_file","arguments":"{\\"path\\":\\"index.html\\",\\"content\\":\\"<h1>Bees</h1>\\"}"}}]}}]}\n\n'));
    r.data(Buffer.from('data: {"choices":[],"usage":{"prompt_tokens":40,"completion_tokens":330}}\n\ndata: [DONE]\n\n'));
    r.end();
    const rate = m.lastGenTokSec();
    assert.ok(rate > 80 && rate < 120, `329 tokens over the reply's 3.29 s, about 100 tok/s: ${rate}`);
});

test('perf on Ollama (OLLAMA_LOAD_SIGNALS_PLAN): busy and waiting from the requests in flight against the slots', () => {
    const p = perfMod.ollamaSample({ inFlight: [1, 2, 0], slots: 2, lastGenTokSec: 42.5, lastActiveTs: 7 });
    assert.deepEqual([p.engine, p.busySlots, p.totalSlots, p.queued, p.lastGenTokSec, p.lastActiveTs], ['ollama', 2, 2, 1, 42.5, 7]);
    assert.deepEqual([p.lastPromptTokSec, p.lastCacheHitRatio, p.kvUsed, p.genTokSec], [null, null, null, null], 'what Ollama cannot give stays null');
    const q = perfMod.ollamaSample({ inFlight: [1], slots: 2 });
    assert.deepEqual([q.busySlots, q.queued, q.lastGenTokSec], [1, 0, null]);
    const none = perfMod.ollamaSample({});
    assert.deepEqual([none.busySlots, none.queued, none.totalSlots], [0, 0, null]);
});

test('seat gate: the reply meter sits beside the pipe: a stream arrives byte for byte (a malformed one too), and its speed is measured', async () => {
    const http = require('http');
    let body = '';
    for (let i = 0; i < 30; i++) body += `data: {"choices":[{"delta":{"content":"t${i} "}}]}\n\n`;
    body += 'data: [DONE]\n\n';
    const junk = Buffer.concat([Buffer.from('data: {"choices":[{"delta":{"content":"é'), Buffer.from([0xff, 0xfe, 0x00]), Buffer.alloc(80 * 1024, 97), Buffer.from('\n\n')]);
    const upstream = http.createServer((req, res) => {
        req.resume();
        res.writeHead(200, { 'content-type': 'text/event-stream' });
        if (req.url.includes('junk')) return res.end(junk);
        const parts = body.match(/[\s\S]{1,50}/g);
        let i = 0;
        const next = () => { if (i < parts.length) { res.write(parts[i++]); setTimeout(next, 3); } else res.end(); };
        next();
    });
    await new Promise((r) => upstream.listen(0, '127.0.0.1', r));
    const seats = seatsMod.createSeats({ capacity: () => 2, idleReleaseSec: () => 900 });
    const meter = seatsMod.createReplyMeter();
    const gate = await seatsMod.startSeatGate({ host: '127.0.0.1', port: 0, upstreamPort: upstream.address().port, seats, idleReleaseSec: () => 900, meter });
    const post = (p) => new Promise((resolve, reject) => {
        const req = http.request({ host: '127.0.0.1', port: gate.address().port, path: p, method: 'POST', headers: { 'content-type': 'application/json' } }, (res) => {
            const chunks = []; res.on('data', (c) => chunks.push(c)); res.on('end', () => resolve(Buffer.concat(chunks)));
        });
        req.on('error', reject); req.end('{"stream":true}');
    });
    try {
        const got = await post('/v1/chat/completions');
        assert.equal(got.toString('utf8'), body, 'the client gets the stream as it came');
        assert.ok(meter.lastGenTokSec() > 0, `the reply was measured: ${meter.lastGenTokSec()}`);
        const gotJunk = await post('/v1/chat/completions?junk=1');
        assert.ok(gotJunk.equals(junk), 'a malformed stream too, byte for byte');
        assert.equal(seats.view().reduce((a, x) => a + x.inFlight, 0), 0, 'both released');
    } finally {
        gate.close();
        upstream.close();
    }
});

test('seats: a refusal says when the soonest IDLE seat frees; none when every seat is generating (plan 0.2)', () => {
    let t = 1000000;
    const s = seatsMod.createSeats({ capacity: () => 2, idleReleaseSec: () => 600, now: () => t });
    s.admit('10.0.0.1');                            // generating (no release)
    s.admit('10.0.0.2');
    assert.equal(s.admit('10.0.0.3').retrySec, null, 'both generating → nothing to promise');
    s.release('10.0.0.2');                         // done at t
    t += 100 * 1000;
    assert.equal(s.admit('10.0.0.3').retrySec, 500, '600 s window − 100 s idle');
    t += 499.5 * 1000;
    assert.equal(s.admit('10.0.0.3').retrySec, 1, 'rounds up, never 0');
});

test('workshop setting: Apply\'s seatIdleSec is refused out of range, changes the live gate with no restart, persists (plan 1.2)', () => {
    const f = path.join(os.tmpdir(), `lol-idle-${process.pid}.json`);
    fs.writeFileSync(f, JSON.stringify({ name: 'Mine', proxy: { port: 4000 } }));
    try {
        const config = defaultConfig();
        // The registry the farm builds, reading the same thunk up.js wires (config.proxy.seatIdleSec).
        let t = 1000000;
        const s = seatsMod.createSeats({ capacity: () => 1, idleReleaseSec: () => config.proxy.seatIdleSec || 900, now: () => t });
        s.admit('10.0.0.1'); s.release('10.0.0.1');
        t += 150 * 1000;
        assert.equal(s.admit('10.0.0.2').retrySec, 750, 'the default 15 min: 900 − 150 s');

        for (const bad of [30, 59, 3601, 90.5, '', 'two', true]) {
            assert.match(upMod.seatIdleChange(config, f, bad).error, /1 to 60 minutes/, String(bad));
        }
        assert.equal(upMod.seatIdleChange(config, f, undefined), null, 'absent: unchanged');
        assert.equal(upMod.seatIdleChange(config, f, 900), null, 'the current value: nothing to do');
        assert.deepEqual(readRawConfig(f), { name: 'Mine', proxy: { port: 4000 } }, 'validating writes nothing');

        const ch = upMod.seatIdleChange(config, f, '120');   // seconds; a string reads as its number, as slots does
        assert.equal(ch.label, 'idle seats free after 2 min');
        assert.equal(ch.apply(), null, 'saved without a warning');
        // The same registry, never rebuilt: the idle seat is now past the hold and goes to the newcomer.
        assert.equal(s.admit('10.0.0.2').ok, true, 'reclaimed at once under the 2 min hold');
        s.release('10.0.0.2');
        t += 30 * 1000;
        assert.equal(s.admit('10.0.0.3').retrySec, 90, 'Retry-After follows: 120 − 30 s');
        assert.deepEqual(readRawConfig(f), { name: 'Mine', proxy: { port: 4000, seatIdleSec: 120 } }, 'only the one key added');
        assert.equal(ConfigSchema.parse(readRawConfig(f)).proxy.seatIdleSec, 120, 'and it boots with it');
        assert.equal(upMod.seatIdleChange(config, null, 600).apply().includes('not saved'), true, 'an unwritable file says so; the change still applies');
        assert.equal(config.proxy.seatIdleSec, 600);
    } finally { fs.unlinkSync(f); }
});

test('panel: "Free an idle seat after" shows while the seat gate is on, minutes on screen over seconds in the value (plan 1.2)', () => {
    const render = loadPanel();
    const html = render(adminState({ capacity: { slots: 2, clients: 0, seats: [], seatIdleSec: 120, slotsVerified: true, unmanagedHosts: [] } }));
    const sel = /<select id="idle-sel" data-orig="(\d+)">([\s\S]*?)<\/select>/.exec(html);
    assert.ok(sel, 'the control is rendered');
    assert.equal(sel[1], '120', 'compared in seconds, the value Apply sends');
    assert.match(sel[2], /<option value="120" selected>2 min<\/option>/);
    assert.match(sel[2], /<option value="900">15 min<\/option>/, 'the default is one click away');
    assert.ok(html.includes('suits a workshop'));
    assert.ok(/<option value="90" selected>1\.5 min</.test(render(adminState({ capacity: { slots: 2, clients: 0, seats: [], seatIdleSec: 90, slotsVerified: true, unmanagedHosts: [] } }))),
        'a hand-set value is shown as it is');
    assert.ok(!render(adminState({ capacity: { slots: 2, clients: 0, seats: null, seatIdleSec: null, slotsVerified: true, unmanagedHosts: [] } })).includes('idle-sel'),
        'gate off (proxy.seatGate false): no control');
    const ext = render(adminState({
        backend: { engine: 'external', alias: 'assistant', model: 'm', baseUrl: 'http://10.0.0.5:8000/v1', contextLength: 32768, contextPerSlot: 32768, slots: 4, slotsVerified: false },
        capacity: { slots: 4, clients: 0, seats: [], seatIdleSec: 900, slotsVerified: false, unmanagedHosts: [] },
    }));
    assert.ok(ext.includes('id="idle-sel"'), 'the gate is the farm\'s own, so an external server keeps the control');
});

test('seat gate: streams pass through, ungated GETs skip admit, full farm gets the OpenAI-style 429', async () => {
    const http = require('http');
    // Mock LiteLLM: echoes the path; the completions route streams two chunks.
    const upstream = http.createServer((req, res) => {
        if (req.url.startsWith('/v1/chat/completions')) {
            res.writeHead(200, { 'content-type': 'text/event-stream' });
            res.write('data: chunk1\n\n');
            setTimeout(() => { res.write('data: chunk2\n\n'); res.end(); }, 30);
        } else {
            res.writeHead(200, { 'content-type': 'application/json' });
            res.end(JSON.stringify({ path: req.url }));
        }
    });
    await new Promise((r) => upstream.listen(0, '127.0.0.1', r));
    const upPort = upstream.address().port;
    let admits = 0; let releases = 0; let full = false; let retrySec = null;
    const seats = {   // scriptable registry: loopback tests can't vary source IPs
        admit: () => { admits++; return full ? { ok: false, cap: 2, used: 2, retrySec } : { ok: true, cap: 2, used: 1 }; },
        release: () => { releases++; },
        view: () => [],
    };
    const gate = await seatsMod.startSeatGate({ host: '127.0.0.1', port: 0, upstreamPort: upPort, seats, idleReleaseSec: () => 900 });
    const gatePort = gate.address().port;
    const fetchRaw = (method, p, body) => new Promise((resolve, reject) => {
        const req = http.request({ host: '127.0.0.1', port: gatePort, method, path: p, headers: { 'content-type': 'application/json' } }, (res) => {
            let buf = '';
            res.on('data', (c) => { buf += c; });
            res.on('end', () => resolve({ status: res.statusCode, headers: res.headers, body: buf }));
        });
        req.on('error', reject);
        if (body) req.write(body);
        req.end();
    });
    try {
        const models = await fetchRaw('GET', '/v1/models');
        assert.equal(models.status, 200);
        assert.equal(admits, 0, 'GET /v1/models must not consume a seat');
        const gen = await fetchRaw('POST', '/v1/chat/completions', '{"messages":[]}');
        assert.equal(gen.status, 200);
        assert.ok(gen.body.includes('chunk1') && gen.body.includes('chunk2'), 'streamed chunks pass through the gate');
        assert.equal(admits, 1);
        assert.equal(releases, 1, 'seat released when the stream finished');
        full = true;
        const refused = await fetchRaw('POST', '/v1/chat/completions', '{"messages":[]}');
        assert.equal(refused.status, 429);
        const err = JSON.parse(refused.body).error;
        assert.equal(err.code, 'lol_seats_full');
        assert.ok(/seats on this server are in use/.test(err.message), 'human-readable refusal (OWUI shows error.message)');
        assert.equal(releases, 1, 'a refused request releases nothing');
        // Retry-After and the sentence agree (plan 0.2): every seat generating → the idle window …
        assert.equal(refused.headers['retry-after'], '900');
        assert.ok(/generating right now/.test(err.message) && /15 min/.test(err.message), err.message);
        // … an idle seat → the seconds until it is reclaimed, said the same way in words.
        retrySec = 125;
        const idle = await fetchRaw('POST', '/v1/responses', '{"input":"x"}');
        assert.equal(idle.status, 429, '/v1/responses is gated too');
        assert.equal(idle.headers['retry-after'], '125');
        assert.ok(/frees in about 2 min/.test(JSON.parse(idle.body).error.message), idle.body);
    } finally {
        gate.close();
        upstream.close();
    }
});

test('seat gate: a program that obeys a wait only under a minute (Cline) is told to come back within one; nobody else is, and Retry-After stays true (FULL_FARM_WAIT_PLAN A)', async () => {
    const http = require('http');
    let retrySec = null; let down = null;
    const seats = { admit: () => ({ ok: false, cap: 2, used: 2, retrySec }), release: () => {}, view: () => [] };
    const gate = await seatsMod.startSeatGate({ host: '127.0.0.1', port: 0, upstreamPort: 9, seats, idleReleaseSec: () => 900, unavailable: () => down });
    const ask = (agent) => new Promise((resolve, reject) => {
        const req = http.request({ host: '127.0.0.1', port: gate.address().port, method: 'POST', path: '/v1/chat/completions', headers: { 'content-type': 'application/json', ...(agent ? { 'user-agent': agent } : {}) } }, (res) => {
            res.resume(); res.on('end', () => resolve([res.statusCode, res.headers['retry-after'], res.headers['retry-after-ms']]));
        });
        req.on('error', reject); req.end('{"messages":[]}');
    });
    const cline = 'ai-sdk-openai-compatible/3.0.67 ai-sdk-provider-utils/5.0.58 bun/1.4.2';   // what 3.0.77 sends
    try {
        assert.deepEqual(await ask(cline), [429, '900', '59000'], 'every seat writing: under a minute, never 60');
        retrySec = 60; assert.deepEqual(await ask(cline), [429, '60', '59000']);
        retrySec = 7; assert.deepEqual(await ask(cline), [429, '7', '7000'], 'a seat that frees sooner: the true wait');
        // Claude Code, LiteLLM of a farm in front of this one, LOL Vibe's agent, a browser, and a request with no name.
        for (const other of ['claude-cli/2.1.358 (external, sdk-cli)', 'AsyncOpenAI/Python 2.44.0', 'deepseek-harness/0.1.7-rc.2', 'Mozilla/5.0', ''])
            assert.deepEqual(await ask(other), [429, '7', undefined], other);
        down = { message: 'This farm\'s model is starting.', code: 'lol_engine_starting', retryAfter: 120 };
        assert.deepEqual(await ask(cline), [503, '120', '59000'], 'a model that starts');
        assert.deepEqual(await ask('Mozilla/5.0'), [503, '120', undefined]);
    } finally { gate.close(); }
});

test('seat gate: on a passworded farm a missing or wrong key gets a 401 and NO seat; the right one is seated (plan 0.1)', async () => {
    const http = require('http');
    let upstreamHits = 0;
    const upstream = http.createServer((req, res) => { upstreamHits++; req.resume(); res.writeHead(200, { 'content-type': 'application/json' }); res.end('{}'); });
    await new Promise((r) => upstream.listen(0, '127.0.0.1', r));
    const seats = seatsMod.createSeats({ capacity: () => 1, idleReleaseSec: () => 900 });
    let pw = 'farm-pw';
    const gate = await seatsMod.startSeatGate({ host: '127.0.0.1', port: 0, upstreamPort: upstream.address().port, seats, idleReleaseSec: () => 900, password: () => pw });
    const post = (p, headers = {}) => new Promise((resolve, reject) => {
        const req = http.request({ host: '127.0.0.1', port: gate.address().port, method: p === '/v1/models' ? 'GET' : 'POST', path: p, headers: { 'content-type': 'application/json', ...headers } }, (res) => {
            let buf = ''; res.on('data', (c) => { buf += c; }); res.on('end', () => resolve({ status: res.statusCode, body: buf }));
        });
        req.on('error', reject);
        req.end(p === '/v1/models' ? undefined : '{"messages":[]}');
    });
    try {
        for (const headers of [{}, { authorization: 'Bearer nope' }, { authorization: 'Bearer farm-pw-and-more' }, { 'x-api-key': 'farm' }]) {
            const r = await post('/v1/chat/completions', headers);
            assert.equal(r.status, 401, JSON.stringify(headers));
            const e = JSON.parse(r.body).error;
            assert.equal(e.code, 'invalid_api_key');
            assert.ok(/password/.test(e.message) && /Authorization/.test(e.message), 'says what is wrong, in words the client classes as auth');
        }
        assert.equal(seats.view().length, 0, 'no seat was claimed by a refused key');
        assert.equal(upstreamHits, 0, 'nothing reached LiteLLM');
        // The model list too (2026-12-05): LiteLLM answered it with a bare 500 or "No connected db.", never a password
        // problem; the gate says it, and lets the right key through.
        for (const headers of [{}, { authorization: 'Bearer nope' }]) {
            const r = await post('/v1/models', headers);
            assert.equal(r.status, 401, `the model list without the password: ${JSON.stringify(headers)}`);
            assert.equal(JSON.parse(r.body).error.code, 'invalid_api_key');
        }
        assert.equal(upstreamHits, 0, 'nothing reached LiteLLM');
        assert.equal((await post('/v1/models', { authorization: 'Bearer farm-pw' })).status, 200, 'the right key reads the model list');
        const open = (method, p) => new Promise((resolve, reject) => {
            const req = http.request({ host: '127.0.0.1', port: gate.address().port, method, path: p }, (res) => { res.resume(); res.on('end', () => resolve(res.statusCode)); });
            req.on('error', reject);
            req.end();
        });
        assert.equal(await open('GET', '/health/liveliness'), 200, 'the liveness check needs no password');
        assert.notEqual(await open('OPTIONS', '/v1/models'), 401, 'a browser\'s preflight carries no key and is not refused');
        upstreamHits = 0;
        assert.equal((await post('/v1/chat/completions', { authorization: 'Bearer farm-pw' })).status, 200);
        assert.equal((await post('/v1/messages', { 'x-api-key': 'farm-pw' })).status, 200, 'Anthropic-style clients send x-api-key');
        assert.equal(seats.view().length, 1, 'the right key takes the seat');
        pw = 'rotated';
        assert.equal((await post('/v1/chat/completions', { authorization: 'Bearer farm-pw' })).status, 401, 'a password changed in the panel applies at once');
        pw = null;
        assert.equal((await post('/v1/chat/completions')).status, 200, 'no password → an open farm, unchanged');
    } finally {
        gate.close();
        upstream.close();
    }
});

test('gate stats: counts, the rolling hour, the fullest moment, first-word percentiles, a fixed size (plan 3.3)', () => {
    let t = 60000 * 29000000;                       // a minute boundary
    const st = seatsMod.createGateStats({ now: () => t });
    st.unauthorized();
    st.admitted(1, 3);
    st.admitted(3, 3);
    st.refused(3, 3);
    st.cancelled(true);
    st.cancelled(false);
    for (let i = 0; i < 18; i++) st.firstByte(400);
    st.firstByte(2500);
    st.firstByte(400000);                           // past the last bin edge
    let h = st.view().lastHour;
    assert.deepEqual([h.admitted, h.refused, h.unauthorized, h.cancelled, h.cancelledBeforeFirstByte], [2, 1, 1, 2, 1]);
    assert.deepEqual([h.peakSeats, h.peakOf, h.peakAt], [3, 3, t]);
    assert.equal(h.timed, 20);
    assert.equal(h.ttfbP50Ms, 500, 'the 400 ms bin reads "within 0.5 s"');
    assert.equal(h.ttfbP95Ms, 3000, '19 of 20 within 3 s');
    assert.equal(h.ttfbMaxMs, 400000);
    assert.equal(st.view().startedAt, 60000 * 29000000);

    t += 5 * 60000;
    st.admitted(3, 3);                              // as full again later: the LATEST time is kept
    t += 25 * 60000;
    st.refused(2, 3);
    h = st.view().lastHour;
    assert.deepEqual([h.refused, h.peakSeats, h.peakAt], [2, 3, 60000 * 29000000 + 5 * 60000]);

    t = 60000 * 29000000 + 66 * 60000;              // minutes 0 and +5 are out of the hour; +30 is in
    h = st.view().lastHour;
    assert.deepEqual([h.admitted, h.refused, h.unauthorized, h.cancelled, h.timed], [0, 1, 0, 0, 0]);
    assert.deepEqual([h.peakSeats, h.ttfbP50Ms, h.ttfbP95Ms, h.ttfbMaxMs], [2, null, null, null]);
    t += 5 * 60000;
    st.admitted(1, 3);
    assert.equal(st.view().lastHour.peakSeats, 2, 'the fullest moment in the window, not the last one');
    const all = st.view().sinceStart;
    assert.deepEqual([all.admitted, all.refused, all.unauthorized, all.cancelled, all.timed, all.peakSeats], [4, 2, 1, 2, 20, 3]);

    t += 3 * 3600 * 1000;
    h = st.view().lastHour;
    assert.deepEqual([h.admitted, h.refused, h.peakSeats, h.peakAt], [0, 0, 0, null], 'a quiet hour reads as quiet');

    // Never more than the hour's 60 buckets, however long or busy: 100 000 events over 5 hours.
    const small = seatsMod.createGateStats({ now: () => t }).minutes;
    for (let i = 0; i < 100000; i++) { t += 180; st.admitted(i % 4, 3); st.firstByte(i % 9000); if (i % 7 === 0) st.refused(3, 3); }
    assert.equal(st.minutes.length, 60);
    assert.ok(st.minutes.every((b) => b.ttfb.length === small[0].ttfb.length), 'fixed bins');
    assert.ok(JSON.stringify({ m: st.minutes, t: st.total }).length < 30000, 'a few KB, whatever the traffic');
    assert.equal(st.view().sinceStart.admitted, 100004);
    // The smallest times read as themselves, not as the first bin edge.
    const quick = seatsMod.createGateStats({ now: () => t });
    quick.firstByte(120); quick.firstByte(80);
    assert.equal(quick.view().lastHour.ttfbP95Ms, 120);
});

test('seat gate: counts what people met — 401, 429, let in, stopped before/after the first word, the wait for it — never who (plan 3.3)', async () => {
    const http = require('http');
    const net = require('net');
    const canBind = await new Promise((r) => { const s = net.createServer(); s.once('error', () => r(false)); s.listen(0, '127.0.0.2', () => s.close(() => r(true))); });
    let upClosed = 0;
    const upstream = http.createServer((req, res) => {
        req.resume();
        res.on('close', () => { upClosed++; });
        const mode = req.headers['x-test'];
        if (mode === 'json') { res.writeHead(200, { 'content-type': 'application/json' }); return res.end('{"choices":[]}'); }
        if (mode === 'hang') return;                                      // queued forever: no first byte
        res.writeHead(200, { 'content-type': 'text/event-stream' });
        if (mode === 'drip') return res.write('data: one\n\n');          // a first word, then nothing
        setTimeout(() => { res.write('data: hello\n\n'); res.end('data: [DONE]\n\n'); }, 300);
    });
    await new Promise((r) => upstream.listen(0, '127.0.0.1', r));
    const seats = seatsMod.createSeats({ capacity: () => 1, idleReleaseSec: () => 900 });
    const real = seatsMod.createGateStats();
    const args = [];   // every value the gate ever hands the stats
    const stats = new Proxy(real, { get: (o, k) => (typeof o[k] === 'function' ? (...a) => { args.push(...a); return o[k](...a); } : o[k]) });
    const gate = await seatsMod.startSeatGate({ host: '127.0.0.1', port: 0, upstreamPort: upstream.address().port, seats, idleReleaseSec: () => 900, password: () => 'pw', stats });
    const call = (mode, { key = 'pw', from, abortOn } = {}) => new Promise((resolve, reject) => {
        const req = http.request({
            host: '127.0.0.1', port: gate.address().port, method: 'POST', path: '/v1/chat/completions', localAddress: from,
            headers: { 'content-type': 'application/json', 'x-test': mode, ...(key ? { authorization: `Bearer ${key}` } : {}) },
        }, (res) => {
            let buf = '';
            res.on('data', (c) => { buf += c; if (abortOn === 'first') req.destroy(); });
            res.on('end', () => resolve({ status: res.statusCode, body: buf }));
            res.on('close', () => resolve({ status: res.statusCode, body: buf }));
        });
        req.on('error', () => resolve({ status: 0 }));
        if (abortOn === 'wait') setTimeout(() => req.destroy(), 150);
        req.end('{"messages":[]}');
    });
    const hour = () => real.view().lastHour;
    try {
        assert.equal((await call('stream', { key: null })).status, 401);
        assert.equal((await call('stream')).status, 200);
        assert.equal((await call('json')).status, 200);
        assert.deepEqual([hour().unauthorized, hour().admitted, hour().timed], [1, 2, 1], 'a non-streamed reply is let in but not timed');
        assert.ok(hour().ttfbMaxMs >= 280 && hour().ttfbP50Ms <= 500 && hour().ttfbP50Ms >= 280, JSON.stringify(hour()));
        await call('hang', { abortOn: 'wait' });
        await waitFor(() => hour().cancelled === 1, 2000, 'a cancel before the first word');
        await call('drip', { abortOn: 'first' });
        await waitFor(() => hour().cancelled === 2, 2000, 'a cancel after the first word');
        assert.deepEqual([hour().cancelledBeforeFirstByte, hour().timed, hour().admitted], [1, 2, 4]);
        await waitFor(() => upClosed >= 4, 2000, 'both stopped requests to reach the upstream');
        if (canBind) {
            assert.equal((await call('stream', { from: '127.0.0.2' })).status, 429, 'a second address on a one-seat farm');
            assert.deepEqual([hour().refused, hour().peakSeats, hour().peakOf], [1, 1, 1]);
        } else console.log('       (429 part skipped: this OS only routes 127.0.0.1)');
        const before = JSON.stringify(real.view());
        await new Promise((r) => http.get(`http://127.0.0.1:${gate.address().port}/v1/models`, (res) => { res.resume(); res.on('end', r); }));
        assert.equal(JSON.stringify(real.view()), before, 'GET /v1/models counts nothing');
        // Never who: the hooks only ever receive numbers and booleans, and the whole state holds no address.
        assert.ok(args.every((a) => typeof a === 'number' || typeof a === 'boolean'), JSON.stringify(args));
        assert.ok(!/127\.0\.0|::1|ffff/.test(JSON.stringify({ m: real.minutes, t: real.total, v: real.view() })), 'no address anywhere in the state');
    } finally {
        gate.close();
        upstream.close();
    }
});

test('panel: the Clients card shows what people met at the gate, and its headline says how many were turned away', () => {
    const render = loadPanel();
    const at = new Date(2026, 9, 4, 14, 5).getTime();
    const realNow = Date.now;
    Date.now = () => at + 10 * 60000;
    try {
        const zero = { admitted: 0, refused: 0, unauthorized: 0, cancelled: 0, cancelledBeforeFirstByte: 0, peakSeats: 0, peakAt: null, peakOf: null, timed: 0, ttfbP50Ms: null, ttfbP95Ms: null, ttfbMaxMs: null };
        const hourStats = { ...zero, admitted: 42, refused: 3, cancelled: 2, cancelledBeforeFirstByte: 1, peakSeats: 3, peakAt: at, peakOf: 3, timed: 40, ttfbP50Ms: 1000, ttfbP95Ms: 3000 };
        const html = render(adminState({ capacity: { slots: 3, clients: 0, seats: [], seatIdleSec: 900, slotsVerified: true, unmanagedHosts: [],
            metrics: { startedAt: at - 3600e3, lastHour: hourStats, sinceStart: { ...hourStats, admitted: 120, refused: 5 } } } }));
        assert.ok(html.includes('· 3 generations turned away in the last hour'), 'the headline, readable with the card folded');
        for (const s of ['42 generations let in', '3 turned away (all seats in use)', '2 stopped before the end (1 before the first word)',
            'fullest: 3 of 3 seats at', 'first word within 1 s for half, 3 s for 95%', '120 generations let in', 'never per person']) {
            assert.ok(html.includes(s), s);
        }
        assert.ok(!html.includes('wrong password'), 'a zero count stays out of the sentence');
        const quiet = render(adminState({ capacity: { slots: 3, clients: 0, seats: [], seatIdleSec: 900, slotsVerified: true, unmanagedHosts: [],
            metrics: { startedAt: at, lastHour: zero, sinceStart: zero } } }));
        assert.ok(!quiet.includes('turned away in the last hour') && quiet.includes('0 generations let in'), 'nobody turned away: no headline');
        assert.ok(!render(adminState()).includes('Last hour'), 'an old farm or the gate off: no line at all');
    } finally {
        Date.now = realNow;
    }
});

test('lol bench --people simulates PEOPLE: one source address each, so the real gate turns the one too many away; --cancel stops streams; --out saves it all (plan 0.5)', async () => {
    const http = require('http');
    const net = require('net');
    const canBind = await new Promise((r) => { const s = net.createServer(); s.once('error', () => r(false)); s.listen(0, '127.0.0.2', () => s.close(() => r(true))); });
    if (!canBind) { console.log('       (skipped: this OS only routes 127.0.0.1 — macOS needs `ifconfig lo0 alias`)'); return 'skip'; }
    let aborted = 0;
    const upstream = http.createServer((req, res) => {   // a mock LiteLLM: 10 tokens, 30 ms apart
        req.resume();
        res.writeHead(200, { 'content-type': 'text/event-stream' });
        let n = 0;
        const t = setInterval(() => {
            if (++n <= 10) return res.write(`data: ${JSON.stringify({ choices: [{ delta: { content: `t${n} ` } }] })}\n\n`);
            clearInterval(t);
            res.end(`data: ${JSON.stringify({ choices: [], usage: { completion_tokens: 10 } })}\n\ndata: [DONE]\n\n`);
        }, 30);
        res.on('close', () => { clearInterval(t); if (!res.writableEnded) aborted++; });
    });
    await new Promise((r) => upstream.listen(0, '127.0.0.1', r));
    const bench = require('../src/commands/bench');
    const out = path.join(os.tmpdir(), `lol-bench-test-${process.pid}.json`);
    const quietly = async (fn) => { const { log: l, warn: w } = console; console.log = console.warn = () => {}; try { return await fn(); } finally { console.log = l; console.warn = w; } };
    const benchAgainst = async (capacity, extra) => {
        const seats = seatsMod.createSeats({ capacity: () => capacity, idleReleaseSec: () => 900 });
        const gate = await seatsMod.startSeatGate({ host: '127.0.0.1', port: 0, upstreamPort: upstream.address().port, seats, idleReleaseSec: () => 900 });
        try {
            const code = await quietly(() => bench.run(['--people', '--users', '4', '--rounds', '1', '--url', `http://127.0.0.1:${gate.address().port}`, '--model', 'fake', '--max-tokens', '10', '--out', out, ...extra]));
            return { code, seated: seats.view().map((s) => s.ip), saved: JSON.parse(fs.readFileSync(out, 'utf8')) };
        } finally { gate.close(); }
    };
    try {
        const full = await benchAgainst(3, []);
        assert.equal(full.code, 0);
        assert.equal(full.saved.sources, 'per-user');
        assert.deepEqual(full.saved.requests.map((x) => x.source).sort(), ['127.0.0.2', '127.0.0.3', '127.0.0.4', '127.0.0.5']);
        assert.equal(full.saved.summary.refused, 1, 'four people, three seats → exactly one 429');
        assert.equal(full.saved.summary.ok, 3);
        assert.equal(new Set(full.seated).size, 3, 'three distinct people hold the three seats');
        assert.equal(full.saved.requests.find((x) => x.status === 429).tokens, undefined, 'the refused one got nothing');
        const stop = await benchAgainst(4, ['--cancel', '0.5']);
        assert.deepEqual([stop.saved.summary.ok, stop.saved.summary.cancelled, stop.saved.summary.refused], [4, 2, 0]);
        assert.equal(stop.saved.requests.filter((x) => x.cancelled).every((x) => x.tokens === 5), true, 'stopped half-way (max-tokens 10)');
        await waitFor(() => aborted === 2, 2000, 'the upstream to see two streams stop');
        assert.equal(stop.saved.summary.tpsMedian > 0, true);
    } finally {
        upstream.close();
        try { fs.unlinkSync(out); } catch { /* none */ }
    }
});

// ---- docs review 2026-09-27 (FA-1 … FA-9) ------------------------------------

// The admin panel's own script, run against a DOM stub: render(state) returns the
// HTML it would put on screen. Every handler is wired onto inert stubs, so this
// exercises exactly what an operator would SEE for a given /lol/admin/state.
// `fetch` and `confirm` can be stubbed, for a test that clicks a button and reads what the panel asked and sent.
function loadPanel({ fetch: fetchFn = () => new Promise(() => {}), confirm: confirmFn = () => false } = {}) {
    const html = fs.readFileSync(path.join(__dirname, '..', 'src', 'admin', 'index.html'), 'utf8');
    const m = /<script>([\s\S]*)<\/script>/.exec(html);
    assert.ok(m, 'panel script block moved — update loadPanel');
    const els = new Map();
    const el = (sel) => {
        if (!els.has(sel)) {
            els.set(sel, {
                innerHTML: '', value: '', dataset: {}, style: {},
                classList: { add() {}, remove() {} },
                querySelector: (s) => el(`${sel} ${s}`), querySelectorAll: () => [],
                addEventListener() {}, focus() {}, select() {},
            });
        }
        return els.get(sel);
    };
    const scrolled = [];   // what the page scrolled into view (getElementById answers from the rendered HTML)
    const document = { querySelector: el, activeElement: null,
        getElementById: (id) => (el('#app').innerHTML.includes(`id="${id}"`) ? { scrollIntoView: () => scrolled.push(id) } : null) };
    const localStorage = { getItem: () => null, setItem() {}, removeItem() {} };
    // eslint-disable-next-line no-new-func
    const fn = new Function('document', 'localStorage', 'setInterval', 'fetch', 'confirm', 'matchMedia',
        `${m[1]}\n;return { render, strataType: (v) => { strataEdit = v; }, switchConfirm: typeof switchConfirm === 'function' ? switchConfirm : () => '', engineClick: typeof engineClick === 'function' ? engineClick : null, setScan: typeof scanResult !== 'undefined' ? (v) => { scanResult = v; } : null, sectionToggled: typeof sectionToggled === 'function' ? sectionToggled : null, presetAsk: typeof presetAsk === 'function' ? presetAsk : null };`);
    const out = fn(document, localStorage, () => 0, fetchFn, confirmFn, () => ({ matches: false }));
    const render = (state) => { out.render(state); return el('#app').innerHTML; };
    render.el = el;   // the stubs, for a test that edits a control after render
    render.switchConfirm = out.switchConfirm;
    render.engineClick = out.engineClick;   // a press on Serve with … (the stubs wire no clicks)
    render.setScan = out.setScan;           // what a look in a folder found ("Use the models in this folder")
    render.toggle = out.sectionToggled;     // a person's click on an engine section's summary: (id, open)
    render.scrolled = scrolled;
    render.strataType = out.strataType;     // what a person typed in Strata's settings, before Apply
    render.presetAsk = out.presetAsk;      // a press on a preset's Review…: the dry run asked, the review drawn
    return render;
}
// One engine section of the rendered panel (its summary and body), whether it is open, and its summary as read.
const engSection = (html, id) => { const i = html.indexOf(`<details class="eng" id="eng-${id}"`); return i < 0 ? '' : html.slice(i, html.indexOf('</details>', i)); };
const engIsOpen = (html, id) => new RegExp(`<details class="eng" id="eng-${id}"[^>]* open>`).test(html);
const engSummary = (html, id) => ((/<summary>([\s\S]*?)<\/summary>/.exec(engSection(html, id)) || [])[1] || '').replace(/<[^>]+>/g, '').replace(/&#39;/g, "'");
// The Access card: what every engine shares.
const accessCard = (html) => { const i = html.indexOf('<div class="card" id="access">'); return i < 0 ? '' : html.slice(i, html.indexOf('<div class="card"', i + 10)); };

function adminState(over = {}) {
    return {
        name: 'Test Farm',
        backend: { engine: 'ollama', alias: 'gemma4:12b', model: 'gemma4:12b', contextLength: 32768, contextPerSlot: 32768, contextAuto: true, slots: 2, slotsVerified: true },
        llamacpp: { enabled: false, running: false, alias: 'assistant', library: [], contextLength: 'auto', contextResolved: null, parallel: 1 },
        ollama: { hosts: ['http://127.0.0.1:11434'], numParallel: 2, contextLength: 'auto', contextResolved: 32768, nativeMax: 262144 },
        capacity: { slots: 2, clients: 0, seats: [], seatIdleSec: 900, slotsVerified: true, unmanagedHosts: [], ollamaEnvAdvice: null },
        models: [
            { id: 'gemma4:12b', size: 8e9, served: true, loaded: true, isDefault: true, servedAs: 'gemma4:12b' },
            { id: 'qwen3:8b', size: 5e9, served: true, loaded: false, isDefault: false, servedAs: 'qwen3:8b' },
            { id: 'llava:7b', size: 4e9, served: false, loaded: false, isDefault: false, servedAs: null },
        ],
        plugins: {}, recommendedClientPlugins: [], clients: [],
        health: { hostsUp: 1, hostsTotal: 1, proxyUp: true, gpu: null, host: null },
        requiresKey: false, job: null, perf: null, perfHistory: [], fit: null,
        ocrModel: 'gemma4:12b', llamacppAvailable: true, llamacppBootError: null,
        ...over,
    };
}

const { ollamaServes, carryNameAcross, applyNamePlan, engineFallback } = require('../src/litellm');

test('ollamaServes: only when neither llama.cpp nor an external server serves (FA-1)', () => {
    const c = defaultConfig();
    assert.equal(ollamaServes(c), true, 'the default farm serves on Ollama');
    c.llamacpp.enabled = true;
    assert.equal(ollamaServes(c), false);
    c.llamacpp.enabled = false; c.external.enabled = true;
    assert.equal(ollamaServes(c), false, 'external boot sets llamacpp.enabled=false — that must NOT read as "Ollama serves"');
    // The routing agrees with the helper: no Ollama deployment while external serves.
    assert.ok(buildLitellmConfig(c).model_list.every((d) => !String(d.litellm_params.model).startsWith('ollama')));
});

test('panel: an external server leaves no Ollama/capacity/context control live (FA-1)', () => {
    const render = loadPanel();
    // Sanity: on the Ollama engine the controls ARE there (so the negative check below bites).
    const ol = render(adminState());
    for (const needle of ['id="ctx-sel"', 'id="slots-sel"', 'data-act=', 'data-dact=']) assert.ok(ol.includes(needle), `ollama view lost ${needle}`);

    const ext = render(adminState({
        backend: { engine: 'external', alias: 'assistant', model: 'deepseek-v4', baseUrl: 'http://10.0.0.5:8000/v1', contextLength: 32768, contextPerSlot: 32768, contextAuto: false, slots: 4, slotsVerified: false },
        capacity: { slots: 4, clients: 0, seats: [], seatIdleSec: 900, slotsVerified: false, unmanagedHosts: [], ollamaEnvAdvice: null },
    }));
    for (const needle of ['id="ctx-sel"', 'id="slots-sel"', 'data-act=', 'data-dact=']) {
        assert.ok(!ext.includes(needle), `external view must not render ${needle}`);
    }
    assert.ok(!ext.includes('These are what this farm serves'), 'the Ollama catalog is standby, not served');
    assert.ok(/External server<\/b>|External server is serving/.test(ext), 'the standby hint names the engine that serves');
    assert.ok(ext.includes('id="sec-in"') && ext.includes('id="settings-apply"'), 'the farm password still applies (it gates the farm proxy)');
});

test('Basalt (BASALT_ENGINE_PLAN): its command keeps privacy.md\'s conditions and the gate\'s seats; Blackwell only, said plainly', () => {
    const b = require('../src/basalt');
    const { ConfigSchema } = require('../src/config');
    assert.equal(ConfigSchema.parse({}).external.basalt, null, 'off by default: an external server stays operator-run');
    const c = ConfigSchema.parse({ external: { enabled: true, parallel: 48, contextLength: 65536, vision: true, basalt: { root: 'C:/basalt', pack: 'C:/m/Qwen4.basalt' } } });
    const a = b.basaltArgs(c.external, 'C:/farm/.basalt.key');
    const val = (f) => a[a.indexOf(f) + 1];
    assert.deepEqual(a.slice(0, 2), ['serve', 'C:/m/Qwen4.basalt']);
    assert.equal(val('--host'), '127.0.0.1', 'loopback only: its request store stays behind the farm');
    assert.equal(val('--api-key-file'), 'C:/farm/.basalt.key', 'the key from a file');
    assert.ok(!a.includes('--api-key'), 'never the key itself, which every process can read on a command line');
    assert.equal(val('--totals-file'), 'none', 'no request counts on disk');
    for (const f of ['--debug', '--request-lines', '--conversation-cache-dir', '--conversation-cache-disk-mib']) assert.ok(!a.includes(f), `never ${f}`);
    // Behind LiteLLM every request looks local to Basalt, which then reads any path or URL a request names as an image
    // or a document: a laptop's /v1/responses `file_url` had the model quote a file of the farm's disk (2026-12-16).
    for (const ex of [c.external, { ...c.external, vision: false }]) {
        const args = b.basaltArgs(ex, 'k');
        assert.ok(args.includes('--image-remote-only'), `every request is treated as remote (vision ${ex.vision})`);
        for (const f of ['--image-dir', '--image-url-host']) assert.ok(!args.includes(f), `no file or web source opened: ${f}`);
    }
    assert.equal(val('--max-running'), '48', "the gate's seats, never Basalt's default of one request at a time");
    assert.equal(b.basaltArgs({ ...c.external, parallel: 200 }, 'k')[a.indexOf('--max-running') + 1], '64', 'Basalt runs 64 at most');
    assert.deepEqual([val('--max-context'), val('--kv'), val('--ple-io'), val('--alias'), val('--health-loading'), val('--vision')], ['65536', 'int8', 'ram', 'assistant', '503', 'dynamic']);
    for (const [cap, yes] of [['12.0', true], ['12.1', true], ['8.9', false], ['10.0', false], [null, false]]) assert.equal(b.isBlackwell(cap), yes, String(cap));
    assert.equal(b.blackwellNote('NVIDIA GeForce RTX 4090', '8.9'), 'Basalt runs only on NVIDIA Blackwell GPUs (RTX 50 series, RTX PRO Blackwell, DGX Spark). This computer\'s GPU is NVIDIA GeForce RTX 4090 (compute capability 8.9): Basalt cannot run here.');
    assert.equal(b.gpuLine('Unknown GPU', null), 'No NVIDIA GPU was found on this computer.');
    assert.equal(b.baseUrlOf(c.external.basalt), 'http://127.0.0.1:8781/v1');
    const withReserve = b.basaltArgs(c.external, 'k', { reserveMib: 11.5 * 1024 });
    assert.equal(withReserve[withReserve.indexOf('--vram-reserve-mib') + 1], '11776', "room kept for the farm's plugins on the card");
    assert.ok(!a.includes('--vram-reserve-mib'), 'none asked, none passed');
    if (process.platform === 'win32') {
        assert.equal(b.basaltEnv({ cudaBin: 'C:\\cuda\\bin' }, { Path: 'C:\\Windows' }, () => true).Path, 'C:\\cuda\\bin;C:\\Windows', "cuBLAS 13 first on Basalt's PATH");
        assert.equal(b.cudaBinOf({ cudaBin: null }, { CUDA_PATH: 'C:\\CUDA' }, (p) => /x64[\\/]cublas64_13\.dll$/.test(p)), require('path').join('C:\\CUDA', 'bin', 'x64'));
    }
    // The model's name: the operator's label, else the pack's, else as before (servedModels, backendInfo).
    const { servedModels } = require('../src/snapshot');
    assert.equal(servedModels(c)[0].underlying, 'Qwen4 · Basalt');
    assert.equal(servedModels(ConfigSchema.parse({ external: { enabled: true, model: 'qwen3.6' } }))[0].underlying, 'qwen3.6');
    // An operator-run external server is still never stopped: stopEngine's Basalt branch needs external.basalt.
    const up = require('fs').readFileSync(require('path').join(__dirname, '..', 'src', 'commands', 'up.js'), 'utf8');
    assert.ok(/if \(e === 'external' && config\.external\.basalt\) \{[^\n]*stopBasalt\(\)[^\n]*\}\n\s*if \(e === 'external' && config\.external\.strata\) \{[^\n]*stopStrata\(\)[^\n]*\}\n\s*return \{ ok: true \};\s*\/\/ an operator-run external server is not ours to stop/.test(up), 'stopEngine stops only a Basalt (or a Strata) the farm runs');
    assert.match(up, /const ours = \(\) => config\.external\.enabled && !engineChanging\(\);\n\s*if \(ours\(\)\) \{\n\s*const alive = await externalAlive\(config\.external\);\n\s*if \(ours\(\) && alive/, 'the health tick leaves a Basalt that loads, or leaves, alone: no fail-over (a real switch: slowToLeave)');
    // Its key reaches no client: the snapshot (/lol/self, the beacon) and the panel's Basalt facts carry none of it.
    const { buildSnapshot } = require('../src/snapshot');
    const keyed = ConfigSchema.parse({ external: { enabled: true, apiKey: 'sekret-basalt-key-0123', parallel: 8, basalt: { root: 'C:/basalt', pack: 'C:/m/Qwen4.basalt' } } });
    assert.ok(!JSON.stringify(buildSnapshot(keyed, { engineUp: true })).includes('sekret-basalt-key-0123'), 'the key is not in the snapshot');
    const facts = /basalt: config\.external\.basalt \? \{([\s\S]*?)\} : null,/.exec(up);
    assert.ok(facts && !/apiKey|key/i.test(facts[1].replace(/\/\/[^\n]*/g, '')), "the panel's Basalt facts name no key");
});

test('Basalt\'s prompt counters: a cached token is inside prompt_tokens_total, so the cache share and the reading speed count what was read', () => {
    const perf = require('../src/perf');
    const m = (all, hit, sec, gen, dec) => perf.parsePrometheus([
        `basalt_prompt_tokens_total{model_name="assistant"} ${all}`, `basalt_prefix_cache_hit_tokens_total{model_name="assistant"} ${hit}`,
        `basalt_prompt_seconds_total{model_name="assistant"} ${sec}`, `basalt_generation_tokens_total{model_name="assistant"} ${gen}`,
        `basalt_decode_seconds_total{model_name="assistant"} ${dec}`].join('\n'));
    // As measured through the PRO 6000's farm (2026-12-23): a new 17,042-token prompt (26,459 tok/s on the panel, cache
    // 0), then the same prompt again, 17,038 of it from the cache: the panel said cache 50 % (and 326,410 tok/s before).
    const s0 = perf.basaltSample(m(1000, 0, 1, 100, 1), 0);
    const s1 = perf.basaltSample(m(18042, 0, 1.644, 140, 1.1), 7000);
    const r1 = perf.sampleRates(s0, s1);
    assert.equal(r1.promptTokSec, Math.round(17042 / 0.644), 'a new prompt: all of it read');
    assert.equal(r1.cacheHitRatio, 0);
    const s2 = perf.basaltSample(m(35084, 17038, 1.75, 180, 1.2), 14000);
    const r2 = perf.sampleRates(s1, s2);
    assert.equal(r2.cacheHitRatio, 1, 'the same prompt again: all but 4 of its tokens from the cache');
    assert.equal(r2.promptTokSec, Math.round(4 / 0.106), 'only the 4 tokens read count, over the seconds spent reading');
    assert.equal(perf.basaltSample(perf.parsePrometheus('basalt_prompt_tokens_total 500\nbasalt_generation_tokens_total 1'), 0).promptTok, 500, 'a Basalt without the hits counter: its prompt tokens as they are');
});

test('Basalt\'s /metrics feed the load and the speeds as a vLLM\'s do, asked as Prometheus text (basaltSample, the sampler)', async () => {
    const perf = require('../src/perf');
    const http = require('http');
    const { makePerfSampler } = require('../src/commands/up');
    // As Basalt v0.10.0 answers (its counters read on the PRO 6000, 2026-12-20): decode_seconds_total is each stream's
    // own time, summed; the time_per_output_token histogram takes ONE value a reply (its mean seconds a token), so it
    // is no time to divide tokens by. The farm did, and showed 14,362 tok/s (spark-59f9's panel, farm-v0.0.67 on 0.8.0).
    const text = ({ gen = 1000, decode = 10, replies = 5, run = 2, wait = 0 } = {}) => [
        '# HELP basalt_generation_tokens_total Number of generation tokens processed.',
        '# TYPE basalt_generation_tokens_total counter',
        `basalt_generation_tokens_total{model_name="assistant"} ${gen}`,
        `basalt_decode_seconds_total{model_name="assistant"} ${decode}`,
        `basalt_time_per_output_token_seconds_sum{model_name="assistant"} ${replies * 0.005}`,
        `basalt_time_per_output_token_seconds_count{model_name="assistant"} ${replies}`,
        `basalt_requests_running{model_name="assistant"} ${run}`,
        `basalt_requests_waiting{model_name="assistant"} ${wait}`,
        'basalt_request_slots{model_name="assistant"} 48',
    ].join('\n');
    assert.equal(perf.vllmSample(perf.parsePrometheus(text()), 0), null, 'not a vLLM');
    assert.equal(perf.basaltSample(perf.parsePrometheus('vllm:num_requests_running 1'), 0), null, 'not Basalt');
    let body = text();
    const accepts = [];
    const fake = http.createServer((req, res) => {
        accepts.push(req.headers.accept || null);
        if (req.url !== '/metrics') { res.writeHead(404); return res.end(); }
        // As Basalt 0.8.0: JSON unless Prometheus text is asked for.
        if (!/text\/plain/.test(req.headers.accept || '')) { res.writeHead(200, { 'content-type': 'application/json' }); return res.end('{"engine":{}}'); }
        res.writeHead(200, { 'content-type': 'text/plain; version=0.0.4' });
        res.end(body);
    });
    await new Promise((r) => fake.listen(0, '127.0.0.1', r));
    const realNow = Date.now;
    let t = 1000;
    Date.now = () => t;
    try {
        const c = defaultConfig();
        Object.assign(c.external, { enabled: true, baseUrl: `http://127.0.0.1:${fake.address().port}/v1`, parallel: 48, contextLength: 65536, apiKey: 'k',
            basalt: { root: 'C:/basalt', pack: 'C:/m/Q.basalt', port: fake.address().port, kv: 'int8', pleIo: 'ram', cudaBin: null } });
        c.llamacpp.enabled = false;
        const health = { engineUp: true, perf: null };
        const sampler = makePerfSampler(c, health, () => false);
        health.perf = await sampler.sample();
        assert.equal(health.perf.engine, 'basalt');
        assert.ok(/text\/plain/.test(accepts[0]), 'Prometheus text is asked for');
        t = 11000;
        body = text({ gen: 3000, decode: 20, replies: 9, run: 3, wait: 1 });
        const p = await sampler.sample();
        assert.deepEqual([p.busySlots, p.queued, p.lastGenTokSec, p.lastThroughputTokSec], [3, 1, 200, 200],
            "2,000 tokens over 10 s of each stream's own time (a person's speed: never 2,000 over the histogram's 0.02 s), and over the 10 s window (everyone's)");
        // An engine that gives no decode time gives no speed, not a wrong one.
        t = 21000;
        body = text({ gen: 5000, decode: 30, replies: 12 }).split('\n').filter((l) => !l.startsWith('basalt_decode_seconds_total')).join('\n');
        assert.equal((await sampler.sample()).genTokSec, null, 'no decode seconds: this window has no speed');
    } finally { Date.now = realNow; fake.close(); }
});

test('panel: Basalt in the external slot is named, and says in plain words it runs only on NVIDIA Blackwell', () => {
    const render = loadPanel();
    const b = require('../src/basalt');
    const backend = { engine: 'external', alias: 'assistant', model: 'Qwen4-35B-A3B-MXFP8 · Basalt', baseUrl: 'http://127.0.0.1:8781/v1', contextLength: 65536, contextPerSlot: 65536, contextAuto: false, slots: 48, slotsVerified: false };
    const capacity = { slots: 48, clients: 0, seats: [], seatIdleSec: 900, slotsVerified: false, unmanagedHosts: [], ollamaEnvAdvice: null };
    const basalt = { pack: 'Qwen4-35B-A3B-MXFP8.basalt', port: 8781, starting: false, blackwell: true, only: b.BLACKWELL_ONLY, gpu: b.gpuLine('NVIDIA RTX PRO 6000 Blackwell Workstation Edition', '12.0'), vision: true, contextLength: 524288 };
    const out = render(adminState({ backend, capacity, basalt, externalConfigured: true }));
    assert.ok(out.includes('<h2 class="ename">Basalt</h2>'), 'the section is called Basalt');
    assert.ok(out.includes('Basalt runs only on NVIDIA Blackwell GPUs (RTX 50 series, RTX PRO Blackwell, DGX Spark). This computer&#39;s NVIDIA RTX PRO 6000 Blackwell Workstation Edition (compute capability 12.0) is one.')
        || out.includes("Basalt runs only on NVIDIA Blackwell GPUs (RTX 50 series, RTX PRO Blackwell, DGX Spark). This computer's NVIDIA RTX PRO 6000 Blackwell Workstation Edition (compute capability 12.0) is one."), 'the plain-words line, with this GPU');
    // The owner could not read "runs it itself, on this computer only (127.0.0.1:8781)" (2026-12-16): plain words now.
    assert.ok(out.includes('Model: Qwen4-35B-A3B-MXFP8.basalt.') && out.includes('Laptops never talk to Basalt: they talk to the farm, and only this computer can reach Basalt (port 8781).'), 'what it is and who reaches it, plainly');
    assert.ok(out.includes('Pictures: read.') && (out.includes("Each person's window: 512k tokens.") || out.includes('Each person&#39;s window: 512k tokens.')), 'pictures and the window it was set up with');
    const blind = render(adminState({ backend, capacity, basalt: { ...basalt, vision: false }, externalConfigured: true }));
    assert.ok(blind.includes('Pictures: not read (<code>external.vision</code> is off'), 'why a picture is refused (the owner\'s T14, 2026-12-16)');
    assert.ok(!out.includes('keeps running and keeps its share of the GPU'), 'switching away stops the Basalt the farm runs: never said to keep running');
    const loading = render(adminState({ backend, capacity, basalt: { ...basalt, starting: true }, externalConfigured: true }));
    assert.ok(loading.includes('<b>loading…</b>'), 'a pack that loads says so');
    // Basalt is the farm's own: never "a server this farm does not run" (the panel walked on a Basalt farm, 2026-12-21).
    assert.ok(out.includes('Serving with Basalt, which this farm starts and stops.') && !out.includes('a server this farm does not run'), 'the Serving card');
    assert.ok(out.includes('of context, as Basalt is set up below.') && !out.includes('as that server was set up'), 'People and context');
    const plain = render(adminState({ externalConfigured: true }));
    assert.ok(!plain.includes('Basalt'), 'an operator-run server is not called Basalt');
    // Standby (vLLM serves): its switch is named, and on another GPU it is disabled with the sentence.
    const vllmBackend = { engine: 'vllm', alias: 'assistant', model: 'Qwen3.6 35B-A3B · NVFP4', contextLength: 65536, contextPerSlot: 65536, contextAuto: false, slots: 48, slotsVerified: true };
    const standby = render(adminState({ backend: vllmBackend, capacity, basalt, externalConfigured: true }));
    assert.ok(/<button class="start" data-serve="external">Serve with Basalt<\/button>/.test(standby), 'Serve with Basalt, enabled on Blackwell');
    const ada = { ...basalt, blackwell: false, gpu: b.gpuLine('NVIDIA GeForce RTX 4090', '8.9') };
    const off = render(adminState({ backend: vllmBackend, capacity, basalt: ada, externalConfigured: true }));
    assert.ok(/data-serve="external" disabled>Serve with Basalt/.test(off), 'disabled on another GPU');
    assert.ok(off.includes('Basalt cannot run here.'), 'and says why');
});

test('Basalt setup (BASALT_SPARK_PLAN): the pins are what Basalt signed; the build, pack and block for a DGX Spark and a PRO 6000', () => {
    const s = require('../src/basaltSetup');
    const b = require('../src/basalt');
    const { ConfigSchema } = require('../src/config');
    const fx = path.join(__dirname, 'fixtures', 'basalt');
    const data = fs.readFileSync(path.join(fx, 'release.json'));
    const sig = fs.readFileSync(path.join(fx, 'release.json.minisig'), 'utf8');
    // Minisign prehashes with BLAKE2b, which the Farm app's Electron Node lacks ("Digest method not supported",
    // 2026-12-17). The farm checks no signature at run time (the pins are in the code): the signature proves the pins,
    // here, on a Node that has it (this computer's, CI's). Everywhere, the pins must equal the manifest's entries.
    const blake = (() => { try { require('crypto').createHash('blake2b512'); return true; } catch { return false; } })();
    if (blake) {
        assert.equal(s.verifyMinisign(data, sig), 'basalt v0.10.0', "release.json is Basalt's, signed with its published key");
        const flipped = Buffer.from(data); flipped[20] ^= 1;
        assert.equal(s.verifyMinisign(flipped, sig), null, 'one byte changed: refused');
        assert.equal(s.verifyMinisign(data, sig, 'RWQAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA'), null, 'another key: refused');
    }
    const man = JSON.parse(data);
    for (const [k, a] of Object.entries(s.ASSETS)) {
        const m = man.assets.find((x) => x.name === a.file);
        assert.ok(m, `${k} is in the signed manifest`);
        assert.deepEqual([m.sha256, m.size], [a.sha256, a.bytes], `${k}: the pinned sha256 and size are the signed ones`);
    }
    assert.equal(s.assetFor('linux', 'arm64').file, 'basalt-v0.10.0-linux-arm64.tar.gz', 'the DGX Spark: Linux on Arm');
    assert.equal(s.assetFor('win32', 'x64').file, 'basalt-v0.10.0-windows-x64.zip');
    assert.equal(s.assetFor('darwin', 'arm64'), null, 'a Mac: no Basalt');
    assert.equal(s.folderOf(s.ASSETS['linux-arm64']), 'basalt-v0.10.0-linux-arm64', "the archive's top folder");
    const spark = { gpu: 'NVIDIA GB10', computeCap: '12.1', vramGb: 119, ramGb: 119, unified: true };
    const pro = { gpu: 'NVIDIA RTX PRO 6000 Blackwell Workstation Edition', computeCap: '12.0', vramGb: 96, ramGb: 126, unified: false };
    assert.equal(s.packFor(spark), s.PACKS.nvfp4, 'the Spark: the 4-bit pack (the owner, 2026-12-17)');
    assert.equal(s.packFor(pro), s.PACKS.mxfp8, 'a 96 GB card: the 8-bit pack, as measured');
    assert.equal(s.packFor({ gpu: 'NVIDIA GeForce RTX 5090', computeCap: '12.0', vramGb: 32, unified: false }), s.PACKS.nvfp4);
    const bs = s.blockFor(spark, '/r', '/p');
    assert.deepEqual([bs.enabled, bs.parallel, bs.contextLength, bs.presencePenalty, bs.vision, bs.basalt.pleIo, bs.basalt.kv, bs.basalt.port],
        [false, 16, 524288, 1.5, true, 'direct', 'int8', 8781], 'the Spark: off until Serve, 16 seats (measured 2026-12-21), 512k, pictures, the n-gram table read from disk');
    const bp = s.blockFor(pro, 'r', 'p');
    assert.deepEqual([bp.parallel, bp.basalt.pleIo], [48, 'ram'], 'a 96 GB card: the measured 48 seats');
    assert.doesNotThrow(() => ConfigSchema.parse({ external: bs }), "the block passes the config's own schema");
    assert.equal(s.setupDir('F:/LlmOnLan', '/farm'), path.join('F:/LlmOnLan', 'basalt'), 'beside the farm\'s other models');
    assert.equal(s.setupDir(null, '/farm'), path.join('/farm', '.basalt'), "else the farm's own .basalt, which a Farm app update keeps");
    assert.ok(s.packUrl(s.PACKS.nvfp4).includes(`/resolve/${s.PACK_REV}/`), 'the pack at the pinned revision, so its sha256 holds');
    const pyproject = 'dependencies = [\n    "numpy==2.5.3",\n    "jinja2==3.1.6",\n    "pyyaml==6.0.3",      # gguf-py\'s\n]\n';
    assert.deepEqual(s.pyDeps(pyproject), ['numpy==2.5.3', 'jinja2==3.1.6', 'pyyaml==6.0.3'], "pyproject.toml's pins, comments left out");
    // Linux: cuBLAS 13's folder on the loader's path; Windows unchanged.
    const lx = b.basaltEnv({ cudaBin: null }, { LD_LIBRARY_PATH: '/x' }, (f) => f === '/usr/local/cuda/lib64/libcublas.so.13', 'linux');
    assert.equal(lx.LD_LIBRARY_PATH, '/usr/local/cuda/lib64:/x', "the toolkit's lib64 first on LD_LIBRARY_PATH");
    assert.equal(b.basaltEnv({ cudaBin: null }, {}, () => false, 'linux').LD_LIBRARY_PATH, undefined, 'none found: the loader\'s own path');
    assert.equal(b.basaltEnv({ cudaBin: '/opt/cuda/lib' }, {}, () => false, 'linux').LD_LIBRARY_PATH, '/opt/cuda/lib', 'the config\'s cudaBin wins');
    // up.js: the system's share on shared memory, the refusals, the download slot (the farm keeps serving).
    const up = fs.readFileSync(path.join(__dirname, '..', 'src', 'commands', 'up.js'), 'utf8');
    assert.equal(b.UNIFIED_SYSTEM_GIB, 8);
    assert.ok(/\+ 1 \+ \(hw\.unified \? basaltMod\.UNIFIED_SYSTEM_GIB : 0\)/.test(up), "Basalt's reserve leaves the system its room on shared memory");
    // Night n° 49: the reserve's OCR part, and its use at the start, each undone, no test failed (3d9350c3).
    assert.ok(/const reserveGib = \(config\.ocr && config\.ocr\.enabled \? config\.vllm\.ocrReserveGib : 0\)\s*\+ embedReserveGib\(\) \+ sttReserveGib\(\) \+ svgReserveGib\(\) \+ 1/.test(up),
        "Basalt's reserve: document reading's model when OCR is on, the plugins not running yet, and 1 GB");
    assert.ok(/basaltMod\.spawnBasalt\(ex, BASALT_KEY_FILE, \{ reserveMib: reserveGib \* 1024 \}\)/.test(up), 'and Basalt starts with it (--vram-reserve-mib)');
    assert.ok(up.includes("'Basalt is already set up on this farm.'") && up.includes("runDownload('basalt', 'Setting up Basalt'"), 'never over a block already there; a download job');
    assert.ok(/basaltSetup: \(!config\.external\.basalt && !config\.external\.strata && !config\.external\.enabled && basaltMod\.isBlackwell\(hw\.computeCap\)/.test(up), 'offered on Blackwell only, never over a developer\'s server');
    // After the job saves the block, the Basalt section and its switch stay without a restart: both read the file live.
    assert.ok(/function externalConfigured\(\) \{\n\s*const raw = readRawConfig\(configPath\);/.test(up), 'externalConfigured reads the config file, not a value from the start');
});

test('A model\'s file is read a second time before it is deleted: one bad reading of a good file of 37 GB was seen on 2027-01-02, and it cost the whole download', async () => {
    const { ensurePack } = require('../src/basaltSetup');
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'lol-pack-'));
    const pack = { file: 'tokenizer/m.gguf', bytes: 4, sha256: 'good', repo: 'a/b', rev: 'c' };
    const at = path.join(dir, pack.file);
    const go = async (sums) => { fs.mkdirSync(path.dirname(at), { recursive: true }); fs.writeFileSync(at, 'four'); const said = []; let read = 0;
        const r = await ensurePack(pack, dir, { download: async () => { throw new Error('not downloaded'); }, sha256File: async () => sums[read++], freeBytes: null, say: (t) => said.push(t) }).catch((e) => e.message);
        return [r === at ? 'there' : r, read, fs.existsSync(at), said.length]; };
    try {
        assert.deepEqual(await go(['good']), ['there', 1, true, 1], 'right at once: read once');
        assert.deepEqual(await go(['bad', 'good']), ['there', 2, true, 2], 'wrong once: read again, kept, and the panel says it reads it again');
        const [words, read, kept] = await go(['bad', 'bad']);
        assert.ok(/its checksum differs/.test(words) && read === 2 && !kept, 'wrong twice: deleted, as before');
    } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});

test('Basalt\'s models (the owner, 2026-12-21: a switch, recommendations per model): the library\'s pins and words, each model\'s settings for a card, the release it needs, the panel\'s Apply checked as it comes', () => {
    const s = require('../src/basaltSetup');
    const b = require('../src/basalt');
    const { ConfigSchema } = require('../src/config');
    const spark = { gpu: 'NVIDIA GB10', computeCap: '12.1', vramGb: 119, unified: true };
    const pro = { gpu: 'NVIDIA RTX PRO 6000 Blackwell Workstation Edition', computeCap: '12.0', vramGb: 96, unified: false };
    const g5090 = { gpu: 'NVIDIA GeForce RTX 5090', computeCap: '12.0', vramGb: 32, unified: false };
    // The library: every pack pinned (a 40-hex revision, a 64-hex sha256, a size), each model's words said, pictures on.
    assert.deepEqual(s.LIBRARY.map((m) => [m.id, !!m.hidden]), [['qwen4-35b-a3b', false], ['muse-glimmer-1.5-30b', false], ['mistral-5-nano', false]],
        'Glimmer shown (the owner, 2026-12-21 16:29)');
    assert.match(s.LIBRARY.find((m) => m.id === 'muse-glimmer-1.5-30b').recommend.watch, /Meta's usage policy: not for people under 18\./,
        'Meta\'s age line stays in the panel\'s Watch line beside Glimmer (other schools install this farm)');
    for (const m of s.LIBRARY) {
        for (const p of m.packs) {
            assert.ok(/^[0-9a-f]{40}$/.test(p.rev) && /^[0-9a-f]{64}$/.test(p.sha256) && p.bytes > 1e9 && /\.basalt$/.test(p.file) && /^jesdga\//.test(p.repo), `${m.id} ${p.id}`);
            assert.ok(s.packUrl(p).startsWith(`https://huggingface.co/${p.repo}/resolve/${p.rev}/`), 'the pack at its pinned revision');
        }
        assert.ok(m.engine.vision, `${m.id}: the library lists only models whose pictures were confirmed`);
        for (const k of ['headline', 'goodFor', 'watch']) assert.ok(typeof m.recommend[k] === 'string' && m.recommend[k].length > 20, `${m.id} ${k}`);
        assert.ok(m.recommend.people.big && m.recommend.people.unified, `${m.id}: what it serves on a PRO 6000 and a Spark`);
    }
    const [qwen, glimmer, nano] = s.LIBRARY;
    assert.equal(qwen.packs.find((p) => p.for === 'big').sha256, s.PACKS.mxfp8.sha256, 'the setup\'s 8-bit pack is the library\'s');
    // Each model's settings for a card: its seats, its window, Qwen's presence penalty and n-gram table for Qwen4 only.
    const q = s.modelBlock(qwen, pro, '/r', '/p/Q.basalt');
    assert.deepEqual([q.parallel, q.contextLength, q.presencePenalty, q.vision, q.basalt.kv, q.basalt.pleIo], [48, 524288, 1.5, true, 'int8', 'ram']);
    assert.deepEqual([s.modelBlock(qwen, spark, 'r', 'p').parallel, s.modelBlock(qwen, spark, 'r', 'p').basalt.pleIo], [16, 'direct'], 'a Spark: 16 seats, the table from disk');
    const gl = s.modelBlock(glimmer, pro, '/r', '/p/G.basalt');
    assert.deepEqual([gl.parallel, gl.contextLength, gl.presencePenalty, gl.basalt.kv, gl.basalt.pleIo], [48, 262144, null, 'int8', null], 'no presence penalty, no n-gram table');
    const na = s.modelBlock(nano, pro, '/r', '/p/N.basalt');
    assert.deepEqual([na.parallel, na.basalt.kv, na.basalt.pleIo, s.modelBlock(nano, spark, 'r', 'p').parallel], [32, null, null, 4], 'Nano: 32 seats on a PRO 6000, Basalt\'s own KV format');
    assert.doesNotThrow(() => ConfigSchema.parse({ external: { enabled: true, ...na } }), 'a null KV format and no n-gram table pass the config\'s schema');
    // A farm that was routed to a server of the operator's own, with the name they gave it, then gets a model of the list (setup, switch and start all save this block).
    const theirs = ConfigSchema.parse({ external: { enabled: true, baseUrl: 'http://127.0.0.1:18301/v1', model: 'nano', label: 'Mistral 5 Nano preview', apiKey: null } });
    const said = (c) => require('../src/snapshot').servedModels(c).map((m) => m.underlying);
    assert.deepEqual(said(theirs), ['Mistral 5 Nano preview'], 'their server, by the name they gave it');
    Object.assign(theirs.external, s.modelBlock(glimmer, spark, '/r', '/p/Muse-Glimmer-1.5-30B-NVFP4.basalt'));
    assert.deepEqual([said(theirs), theirs.external.model], [['Muse-Glimmer-1.5-30B-NVFP4 · Basalt'], null], 'the model that serves now, not the name of the server before');
    // basaltArgs: --kv and --ple-io only when the model has them.
    const args = b.basaltArgs({ alias: 'assistant', parallel: 32, contextLength: 262144, vision: true, basalt: na.basalt }, 'k');
    assert.ok(!args.includes('--kv') && !args.includes('--ple-io'), args.join(' '));
    const qargs = b.basaltArgs({ alias: 'assistant', parallel: 48, contextLength: 524288, vision: true, basalt: q.basalt }, 'k');
    assert.deepEqual([qargs[qargs.indexOf('--kv') + 1], qargs[qargs.indexOf('--ple-io') + 1]], ['int8', 'ram']);
    // A model's pack for a card, and a pack's model.
    assert.deepEqual([s.modelPack(qwen, pro).label, s.modelPack(qwen, spark).label, s.modelPack(qwen, g5090).label, s.modelPack(glimmer, spark).label], ['8-bit', '4-bit', '4-bit', '4-bit']);
    assert.equal(s.modelOfPack('F:\\LlmOnLan\\basalt\\models\\Qwen4-35B-A3B-MXFP8.basalt').id, 'qwen4-35b-a3b');
    assert.equal(s.modelOfPack('/home/x/.basalt/models/Mistral-5-Nano-Preview-MXFP4.basalt').id, 'mistral-5-nano');
    assert.equal(s.modelOfPack('/x/Other.basalt'), null);
    // The release a model needs: v0.8.0 serves Qwen4, not Glimmer (0.10.0) nor Nano (0.9.0); v0.10.0 serves all.
    assert.deepEqual([s.versionOf('F:\\LlmOnLan\\basalt\\basalt-v0.8.0-windows-x64'), s.versionOf('v0.10.0'), s.versionOf('/x/nothing')], ['0.8.0', '0.10.0', null]);
    assert.deepEqual(s.LIBRARY.map((m) => s.runsModel('/x/basalt-v0.8.0-linux-arm64', m)), [true, false, false]);
    assert.deepEqual(s.LIBRARY.map((m) => s.runsModel('/x/basalt-v0.10.0-linux-arm64', m)), [true, true, true]);
    assert.equal(s.versionAtMost('0.9.0', '0.10.0'), true, 'compared as numbers, not text');
    // The panel's Apply, checked as it comes: a number is a number, nothing converted.
    const ex = { contextLength: 524288, parallel: 48, vision: true };
    assert.deepEqual(s.settingsPatch({ contextLength: 1048576, parallel: 16, vision: true }, ex, qwen), { patch: { contextLength: 1048576, parallel: 16, vision: true } });
    assert.deepEqual(s.settingsPatch({ contextLength: 524288, parallel: 48, vision: true }, ex, qwen), { same: true });
    for (const bad of [null, 5, {}, { contextLength: '524288', parallel: 48, vision: true }, { contextLength: 500000, parallel: 48, vision: true },
        { contextLength: 524288, parallel: 0, vision: true }, { contextLength: 524288, parallel: 65, vision: true }, { contextLength: 524288, parallel: 4.5, vision: true },
        { contextLength: 524288, parallel: '8', vision: true }, { contextLength: 524288, parallel: 8, vision: 'true' }, { contextLength: { toString: 1 }, parallel: 8, vision: true }]) {
        assert.ok(s.settingsPatch(bad, ex, qwen).error, JSON.stringify(bad));
    }
    assert.match(s.settingsPatch({ contextLength: 2097152, parallel: 8, vision: true }, ex, qwen).error, /64k to 1024k/);
    // up.js: the routes, the controls, the restart after a stop by itself (once in 5 minutes, never after `lol down`).
    const up = fs.readFileSync(path.join(__dirname, '..', 'src', 'commands', 'up.js'), 'utf8');
    const self = fs.readFileSync(path.join(__dirname, '..', 'src', 'selfServer.js'), 'utf8');
    for (const r of ["'/lol/admin/basalt-model'", "'/lol/admin/basalt-update'", "'/lol/admin/basalt-settings'"]) assert.ok(self.includes(r), r);
    assert.ok(/if \(served\) onBasaltDown\(code\);/.test(up), 'only a Basalt that served is started again');
    // The release that serves is the one Basalt was started from, not the config's after an Update (2026-12-23).
    assert.ok(/basaltChild = child;\n\s*basaltState\.root = b\.root;/.test(up)
        && /running: basaltChild && basaltState\.root \? basaltSetupMod\.versionOf\(basaltState\.root\) : null/.test(up), 'the release line says what runs');
    assert.ok(!/Apply, or a model's Serve/.test(up) && /or the farm's next start \(close the Farm app and open it\)/.test(up), 'the update names ways that start it');
    assert.ok(/function onBasaltDown\(code\) \{\n\s*if \(stopping \|\| engineOf\(config\) !== 'external' \|\| !config\.external\.basalt\) return;\n\s*if \(downAsked\(\)\) return;\n\s*if \(Date\.now\(\) - basaltLastRestart < 5 \* 60 \* 1000\)/.test(up), 'not while stopping, not after lol down, once in 5 minutes');
    assert.ok(/settings that do not start are put back/.test(up) && /Object\.assign\(config\.external, before\);\n\s*save\(before\);/.test(up), 'settings that do not start are put back, in the file too');
});

test('Basalt setup job: refuses another GPU, a full disk and a download that is not the signed file (nothing kept)', async () => {
    const s = require('../src/basaltSetup');
    const b = require('../src/basalt');
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'lol-basalt-setup-'));
    const spark = { gpu: 'NVIDIA GB10', computeCap: '12.1', vramGb: 119, unified: true };
    const deps = (over = {}) => ({ download: async () => { throw new Error('no download expected'); }, extract: async () => {}, sha256File: async () => 'x',
        freeBytes: async () => 500e9, resolvePython: () => null, basalt: b, ...over });
    try {
        await assert.rejects(s.setup({ hw: { gpu: 'NVIDIA GeForce RTX 4090', computeCap: '8.9' }, storageDir: tmp, farmDir: tmp, platform: 'linux', arch: 'arm64' }, deps()),
            /Basalt runs only on NVIDIA Blackwell GPUs/);
        await assert.rejects(s.setup({ hw: spark, storageDir: tmp, farmDir: tmp, platform: 'darwin', arch: 'arm64' }, deps()), /no build for this computer/);
        await assert.rejects(s.setup({ hw: spark, storageDir: tmp, farmDir: tmp, platform: 'linux', arch: 'arm64' }, deps({ freeBytes: async () => 10e9 })),
            /Basalt needs about 36 GB free/, 'the 4-bit pack and the release do not fit in 10 GB');
        const archive = path.join(tmp, 'basalt-v0.10.0-linux-arm64.tar.gz');
        const bad = deps({ download: async () => { fs.writeFileSync(archive, 'not it'); return { path: archive }; }, sha256File: async () => 'deadbeef' });
        await assert.rejects(s.setup({ hw: spark, storageDir: tmp, farmDir: tmp, platform: 'linux', arch: 'arm64' }, bad), /not the file Basalt v0\.10\.0 signed/);
        assert.ok(!fs.existsSync(archive), 'the wrong file is deleted');
    } finally { fs.rmSync(tmp, { recursive: true, force: true }); }
});

// Farm v0.0.68 to v0.0.72: the setup ended on "say is not defined" after the whole download (found 2026-12-31).
test('Basalt\'s setup goes to its end: the release, its Python, the chosen model\'s pack, Basalt\'s own check, and the block to save, switched off; the stand-in then starts with it and answers', async () => {
    const s = require('../src/basaltSetup'); const b = require('../src/basalt'); const fake = require('./fake-basalt');
    const { ConfigSchema } = require('../src/config'); const { killTree } = require('../src/proc');
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'lol-basalt-setup-'));
    const hw = { gpu: 'NVIDIA GeForce RTX 5090', computeCap: '12.0', vramGb: 32, ramGb: 64, unified: false };
    const glimmer = s.LIBRARY.find((m) => m.id === 'muse-glimmer-1.5-30b'); const asset = s.assetFor('win32', 'x64');
    const said = []; const ran = []; const sums = {}; let child = null;
    const small = { ...glimmer, packs: [{ ...glimmer.packs[0], bytes: 4 }] };
    try {
        if (!fake.install(path.join(dir, 'probe'))) return 'skip';
        const block = await s.setup({ hw, storageDir: dir, farmDir: dir, model: small, platform: process.platform === 'win32' ? 'win32' : 'linux', arch: 'x64' }, {
            download: async (url) => { const p = path.join(dir, path.basename(url)); fs.writeFileSync(p, 'pack'); sums[p] = /\.basalt$/.test(url) ? glimmer.packs[0].sha256 : (/windows/.test(url) ? asset : s.assetFor('linux', 'x64')).sha256; return { path: p }; },
            extract: async (file, to) => { fake.install(path.join(to, path.basename(file).replace(/\.(tar\.gz|zip)$/, ''))); },
            sha256File: async (p) => sums[p] || glimmer.packs[0].sha256, freeBytes: async () => 500e9, resolvePython: () => ({ cmd: 'python' }), basalt: b,
            say: (t) => said.push(t), run: async (f, a) => { ran.push([path.basename(f), a[0]]); return { code: 0, out: '' }; },
        });
        assert.deepEqual([block.enabled, block.parallel, block.contextLength, path.basename(block.basalt.pack)], [false, 16, 262144, 'Muse-Glimmer-1.5-30B-NVFP4.basalt'], 'the model asked for, with its own settings');
        assert.equal(said[said.length - 1], 'Basalt checks this computer');
        assert.deepEqual(ran[ran.length - 1][1], 'doctor', 'and it does');
        // The stand-in, started by the farm's own code on what the setup made.
        const port = await new Promise((r) => { const x = require('http').createServer().listen(0, '127.0.0.1', () => { const p = x.address().port; x.close(() => r(p)); }); });
        const ex = ConfigSchema.parse({ external: { ...block, basalt: { ...block.basalt, port } } }).external;
        const key = b.writeKeyFile(path.join(dir, 'key'));
        child = b.spawnBasalt(ex, path.join(dir, 'key'), { reserveMib: 1024 });
        assert.ok(await b.waitForBasalt(ex.basalt, 20000, () => child.exitCode != null), 'it starts');
        const ask = (k) => fetch(`${b.baseUrlOf(ex.basalt)}/chat/completions`, { method: 'POST', headers: { authorization: `Bearer ${k}` }, body: '{"model":"x"}' });
        assert.equal((await (await ask(key)).json()).choices[0].message.content, 'Bonjour de Muse-Glimmer-1.5-30B-NVFP4');
        assert.equal((await ask('another')).status, 401);
        assert.ok(JSON.parse(fs.readFileSync(path.join(ex.basalt.root, 'seen.json'), 'utf8')).includes('--image-remote-only'));
    } finally { if (child) await killTree(child.pid); await new Promise((r) => setTimeout(r, 200)); try { fs.rmSync(dir, { recursive: true, force: true }); } catch { /* a file still held: a temporary folder */ } }
});

test('panel: a Blackwell farm with no Basalt is offered Set up Basalt (what it downloads, where, how long); not when Basalt is there', () => {
    const render = loadPanel();
    const basaltSetup = { version: 'v0.8.0', only: 'Basalt runs only on NVIDIA Blackwell GPUs (RTX 50 series, RTX PRO Blackwell, DGX Spark).',
        gpu: "This computer's NVIDIA GB10 (compute capability 12.1) is one.", pack: 'Qwen4 35B-A3B, 4-bit', packGb: 34, releaseMb: 93, dir: '/home/x/farm/.basalt', seats: 8 };
    const ollamaBackend = { engine: 'ollama', alias: 'qwen3.8:27b', model: 'qwen3.8:27b', contextLength: 32768, contextPerSlot: 32768, slots: 2, slotsVerified: true };
    const out = render(adminState({ backend: ollamaBackend, basaltSetup }));
    assert.ok(out.includes('<h2 class="ename">Basalt</h2>'), 'the section is called Basalt');
    assert.ok(/<button class="start" data-basalt-setup="1">Set up Basalt<\/button>/.test(out), 'the button');
    assert.ok(out.includes('Downloads Basalt v0.8.0 (93 MB, from GitHub) and Qwen4 35B-A3B, 4-bit for it (34 GB, from Hugging Face) into /home/x/farm/.basalt'), 'what and where');
    assert.ok(out.includes('about 94 minutes') && out.includes('the farm keeps serving meanwhile') && out.includes('an interrupted download starts over'), 'how long, and the ceiling said');
    assert.ok(!out.includes('data-serve="external"'), 'no Serve with Basalt before it is set up');
    const busy = render(adminState({ backend: ollamaBackend, basaltSetup, download: { label: 'Downloading a model', done: false } }));
    assert.ok(/data-basalt-setup="1" disabled>/.test(busy), 'off while another download runs');
    assert.ok(!render(adminState({ backend: ollamaBackend })).includes('Set up Basalt'), 'no offer: nothing of Basalt');
});

test('panel: Basalt\'s section lists its models with their recommendation for this GPU and Serve, Download or Update Basalt; its settings have one Apply', () => {
    const render = loadPanel();
    const be = { engine: 'external', alias: 'assistant', model: 'Qwen4-35B-A3B-MXFP8 · Basalt', contextLength: 524288, contextPerSlot: 524288, slots: 48, slotsVerified: false };
    const model = (over) => ({ id: 'qwen4-35b-a3b', name: 'Qwen4 35B-A3B', maker: 'Qwen (Alibaba)', licence: 'Apache-2.0', pack: '8-bit', gb: 62, onDisk: true, current: true, runs: true,
        minVersion: '0.8.0', seats: 48, window: 524288, headline: 'The class model.', people: '48 people at once on an RTX PRO 6000, through the farm', goodFor: 'A class chatting.', watch: 'Weaker on larger code.', ...over });
    const basalt = { pack: 'Qwen4-35B-A3B-MXFP8.basalt', port: 8781, starting: false, blackwell: true, only: 'Basalt runs only on NVIDIA Blackwell GPUs.', gpu: 'This computer\'s GPU is one.',
        vision: true, contextLength: 524288, parallel: 48, maxWindow: 1048576, visionAvailable: true, release: { version: '0.8.0', latest: '0.10.0' },
        models: [model(), model({ id: 'mistral-5-nano', name: 'Mistral 5 Nano (preview)', pack: '4-bit', gb: 59, onDisk: false, current: false, runs: false, minVersion: '0.9.0', seats: 32, window: 262144 }),
            model({ id: 'other', name: 'Another', onDisk: true, current: false, runs: true })] };
    const out = render(adminState({ backend: be, basalt, externalConfigured: true }));
    assert.ok(out.includes('<div class="mname">Qwen4 35B-A3B <span class="badge">8-bit</span></div>') && out.includes('<span class="badge on">serving</span>'), 'the one it serves');
    assert.ok(out.includes('<b>The class model.</b> 48 people at once on an RTX PRO 6000, through the farm.') && out.includes('Good for: A class chatting.') && out.includes('Watch: Weaker on larger code.'), 'its recommendation, macro first');
    assert.ok(out.includes('<span class="meta">needs Basalt 0.9.0</span>'), 'a model the release cannot run: said, no button');
    assert.ok(out.includes('data-bserve="other"'), 'Serve for one on this computer');
    assert.ok(out.includes('Update Basalt') && out.includes('This farm has Basalt 0.8.0; 0.10.0 runs every model above.') && out.includes('data-bupdate="1"'), 'the update offered');
    assert.ok(out.includes('<option value="524288" selected>512k tokens</option>') && out.includes('<option value="1048576">1M tokens</option>'), 'the window, up to the model\'s ceiling');
    assert.ok(out.includes('id="bseats" type="number" min="1" max="64" value="48"') && /id="bvis" type="checkbox" checked/.test(out), 'seats and pictures');
    assert.ok(/data-bapply="1" disabled/.test(out), 'Apply waits for a change');
    const down = render(adminState({ backend: be, basalt: { ...basalt, running: false }, externalConfigured: true }));
    assert.ok(/data-bserve="qwen4-35b-a3b">Start<\/button>/.test(down) && !down.includes('badge on">serving'), 'Basalt down: Start on the model it serves');
    assert.ok(render(adminState({ backend: be, basalt: { ...basalt, vision: false }, externalConfigured: true })).includes('Pictures: not read (Pictures is off in the Settings below)'), 'why a picture is refused, where it is set now');
    const current = render(adminState({ backend: be, basalt: { ...basalt, release: { version: '0.10.0', latest: '0.10.0' }, models: [model(), model({ id: 'mistral-5-nano', name: 'Mistral 5 Nano (preview)', onDisk: false, current: false, gb: 59 })] }, externalConfigured: true }));
    assert.ok(!current.includes('data-bupdate') && current.includes('data-bdl="mistral-5-nano"') && current.includes('Download 59 GB'), 'up to date: no update; a model not here: its download and size');
    assert.ok(!current.includes('is downloaded'), 'serving the latest: nothing more said');
    // Updated, still serving the old release (2026-12-23, spark-59f9: the row left, v0.8.0 served on, nothing said it).
    const pending = render(adminState({ backend: be, basalt: { ...basalt, release: { version: '0.10.0', latest: '0.10.0', running: '0.8.0' } }, externalConfigured: true }));
    assert.ok(!pending.includes('data-bupdate') && pending.includes('Basalt 0.10.0 is downloaded')
        && pending.includes('Basalt still serves with 0.8.0 until it starts again') && pending.includes('close the Farm app and open it'), 'downloaded, not serving yet: said, and how it starts');
    // A Basalt NEWER than the farm's pin (2026-12-23, spark-59f9: v0.11.0 installed by hand under a v0.10.0 pin): never
    // offered the older one as an "update", which would have moved it back.
    for (const [version, latest] of [['0.11.0', '0.10.0'], ['0.10.1', '0.10.0'], ['1.0.0', '0.10.0']]) {
        const newer = render(adminState({ backend: be, basalt: { ...basalt, release: { version, latest, running: version } }, externalConfigured: true }));
        assert.ok(!newer.includes('data-bupdate') && !newer.includes('Update Basalt'), `Basalt ${version} under a ${latest} pin: no downgrade offered`);
    }
    const nine = render(adminState({ backend: be, basalt: { ...basalt, release: { version: '0.9.0', latest: '0.10.0' } }, externalConfigured: true }));
    assert.ok(nine.includes('data-bupdate') && nine.includes('This farm has Basalt 0.9.0; 0.10.0 runs every model above.'), '0.9.0 under a 0.10.0 pin: older, compared as numbers, not as text');
});

test('panel: llama.cpp standby hides Offer/Default, and Rename on the default row', () => {
    const render = loadPanel();
    const out = render(adminState({
        backend: { engine: 'llama.cpp', alias: 'assistant', model: 'Qwen3.8-27B-UD-IQ2_S', contextLength: 65536, contextPerSlot: 65536, contextAuto: true, kvUnified: true, slots: 1, slotsVerified: true },
        llamacpp: { enabled: true, running: true, alias: 'assistant', library: [], contextLength: 'auto', contextResolved: 65536, parallel: 1 },
    }));
    assert.ok(!out.includes('data-act=') && !out.includes('data-dact='));
    assert.ok(!out.includes('data-rn="gemma4:12b"'), 'the default takes llama.cpp\'s name on a switch back — no dead Rename');
    assert.ok(out.includes('data-rn="qwen3:8b"'), 'other standby rows can still be named');
    assert.ok(out.includes('llama.cpp is serving'));
});

test('panel: Ollama "people served at once" shows and sends the PER-BOX value (FA-9)', () => {
    const render = loadPanel();
    const out = render(adminState({
        backend: { engine: 'ollama', alias: 'gemma4:12b', model: 'gemma4:12b', contextLength: 32768, contextPerSlot: 32768, contextAuto: true, slots: 4, slotsVerified: true },
        ollama: { hosts: ['http://a:11434', 'http://b:11434'], numParallel: 2, contextLength: 'auto', contextResolved: 32768, nativeMax: 262144 },
        capacity: { slots: 4, clients: 0, seats: [], seatIdleSec: 900, slotsVerified: true, unmanagedHosts: [], ollamaEnvAdvice: null },
    }));
    const sel = /<select id="slots-sel" data-orig="(\d+)">([\s\S]*?)<\/select>/.exec(out);
    assert.ok(sel, 'slots select rendered');
    assert.equal(sel[1], '2', 'compared against numParallel, the value Apply writes');
    const chosen = /<option value="(\d+)" selected>/.exec(sel[2]);
    assert.equal(chosen && chosen[1], '2', '2 hosts × 2 must show 2 per box, not the total 4');
    assert.ok(out.includes('People served at once, per box'));
    assert.ok(out.includes('4 across the farm now'), 'the farm total is still stated');
});

test('an engine switch carries the served name both ways, per-model alias included (FA-2)', () => {
    const defId = (c) => buildSnapshot(c, {}).models.find((m) => m.default).id;
    const switchTo = (c, toLc) => {
        const snapshotBefore = JSON.stringify(c);
        const plan = carryNameAcross(c, toLc ? 'ollama' : 'llamacpp', toLc ? 'llamacpp' : 'ollama');
        assert.equal(JSON.stringify(c), snapshotBefore, 'carryNameAcross is pure — it only returns a plan');
        applyNamePlan(c, plan);
        c.llamacpp.enabled = toLc;
        return plan;
    };

    // Renamed per row on Ollama (the only way the panel names an Ollama model).
    let c = defaultConfig();
    c.models = [{ id: 'gemma4:12b', default: true, alias: 'tutor' }, { id: 'qwen3:8b' }];
    let before = defId(c);
    assert.equal(before, 'tutor');
    switchTo(c, true);
    assert.equal(defId(c), before, 'Ollama → llama.cpp keeps "tutor"');
    // Renamed on llama.cpp, then back: the default's own alias takes the new name.
    c.llamacpp.alias = 'coach';
    before = defId(c);
    switchTo(c, false);
    assert.equal(defId(c), before, 'llama.cpp → Ollama keeps "coach"');
    assert.equal(c.models[0].alias, 'coach', 'written onto the own alias (it outranks modelAlias)');

    // The global modelAlias path.
    c = defaultConfig();
    c.modelAlias = 'helper';
    before = defId(c);
    switchTo(c, true);
    assert.equal(defId(c), before);
    assert.equal(c.modelAlias, null, 'llamacpp.alias is the single source of truth while llama.cpp serves');
    before = defId(c);
    switchTo(c, false);
    assert.equal(defId(c), before);

    // A raw checkpoint id is not carried to llama.cpp; coming back, llama.cpp's name is.
    c = defaultConfig();
    c.llamacpp.enabled = true;
    before = defId(c);
    assert.equal(before, 'assistant');
    switchTo(c, false);
    assert.equal(defId(c), 'assistant');

    // Never creates a duplicate route: another model already named like llama.cpp.
    c = defaultConfig();
    c.llamacpp.enabled = true;
    c.models = [{ id: 'gemma4:12b', default: true }, { id: 'qwen3:8b', alias: 'assistant' }];
    assert.deepEqual(carryNameAcross(c, 'llamacpp', 'ollama'), {}, 'skip rather than merge two models into one name');
});

test('a fallback serves the name chats are bound to, in memory only (FA-3)', () => {
    const snapId = (c) => buildSnapshot(c, {}).models.find((m) => m.default).id;
    // No prebuilt / start failure / second crash: llama.cpp → Ollama.
    let c = defaultConfig();
    c.llamacpp.enabled = true; c.modelAlias = null;
    const plan = engineFallback(c, 'llamacpp');
    assert.equal(c.llamacpp.enabled, false);
    assert.equal(snapId(c), 'assistant', 'not the raw gemma4:12b');
    assert.deepEqual(plan, { modelAlias: 'assistant' });
    // The operator's own Ollama name wins over the engine alias.
    c = defaultConfig();
    c.llamacpp.enabled = true;
    c.models = [{ id: 'gemma4:12b', default: true, alias: 'tutor' }];
    assert.deepEqual(engineFallback(c, 'llamacpp'), {});
    assert.equal(snapId(c), 'tutor');
    // External down at boot, Ollama stands in → under the external alias.
    c = defaultConfig();
    c.external.enabled = true; c.external.alias = 'deepseek';
    engineFallback(c, 'external');
    assert.equal(c.external.enabled, false);
    assert.equal(snapId(c), 'deepseek');
    // External down, llama.cpp stands in → under the external alias; if llama.cpp
    // then fails too, Ollama still answers to it.
    c = defaultConfig();
    c.external.enabled = true; c.external.alias = 'deepseek'; c.llamacpp.enabled = true;
    engineFallback(c, 'external');
    assert.equal(snapId(c), 'deepseek');
    engineFallback(c, 'llamacpp');
    assert.equal(snapId(c), 'deepseek');
    // engineFallback takes a config object, never a path: it cannot write the file.
    assert.equal(engineFallback.length, 2);
});

test("web search keeps no search on the farm's disk: with the hook, every SearXNG cache is in memory and its temp folder stays empty (2026-12-07)", () => {
    const searxngMod = require('../src/searxng');
    const { execFileSync } = require('child_process');
    if (!searxngMod.installed()) { console.log('       (skipped: SearXNG is not installed in this checkout)'); return 'skip'; }
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'lol-sx-hook-'));
    const py = [
        'import os, time',
        'from searx.enginelib import ENGINES_CACHE, EngineCache',
        'from searx.data import core, CURRENCIES',
        'core.get_cache().connect().close(); ENGINES_CACHE.connect().close()   # as searx/webapp.py init() does first',
        'e = EngineCache("duckduckgo_web")',
        'e.set("nextpage_url|my salary|2", "https://duckduckgo.com/d.js?q=my+salary", expire=7200)',
        'e.set("short", "v", expire=1)',
        'time.sleep(1.2)',
        'print(type(ENGINES_CACHE).__name__, type(core.get_cache()).__name__, e.get("nextpage_url|my salary|2") is not None, e.get("short"), CURRENCIES.name_to_iso4217("euro"), len(os.listdir(os.environ["TMP"])))',
    ].join('\n');
    try {
        const out = execFileSync(path.join(searxngMod.TMP, '..', 'venv', process.platform === 'win32' ? 'Scripts/python.exe' : 'bin/python'), ['-c', py], {
            cwd: path.join(searxngMod.TMP, '..', 'src'),
            env: { ...process.env, PYTHONPATH: searxngMod.HOOK, TMP: tmp, TEMP: tmp, TMPDIR: tmp, PYTHONUTF8: '1', SEARXNG_SETTINGS_PATH: path.join(searxngMod.TMP, '..', 'settings.yml') },
            encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'],
        }).trim().split('\n').pop();
        assert.equal(out, 'ExpireCacheMemory ExpireCacheMemory True None EUR 0', 'the caches in memory, an entry kept, one expired, the data tables loaded, no file');
    } finally { fs.rmSync(tmp, { recursive: true, force: true }); }
});

test("web search turns off when SearXNG writes a cache file to disk: the hook did not load (review 2026-12-08 M3)", async () => {
    const searxngMod = require('../src/searxng');
    const desc = require('../src/plugins/registry').DESCRIPTORS.find((d) => d.id === 'websearch');
    // cacheOnDisk reads the folder: only SearXNG's cache files count, a missing folder is none.
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'lol-sx-m3-'));
    try {
        assert.deepEqual(searxngMod.cacheOnDisk(tmp), []);
        fs.writeFileSync(path.join(tmp, 'other.txt'), 'x');
        fs.writeFileSync(path.join(tmp, 'sxng_cache_ENGINES_CACHE.db'), 'x');
        assert.deepEqual(searxngMod.cacheOnDisk(tmp), ['sxng_cache_ENGINES_CACHE.db']);
        assert.deepEqual(searxngMod.cacheOnDisk(path.join(tmp, 'gone')), []);
    } finally { fs.rmSync(tmp, { recursive: true, force: true }); }
    // The start: healthy and JSON on, but a cache file → not ok, an error that says why; none → up as before.
    const real = { wait: searxngMod.waitForSearxng, disk: searxngMod.cacheOnDisk };
    try {
        searxngMod.waitForSearxng = async () => ({ up: true, jsonOk: true });
        searxngMod.cacheOnDisk = () => ['sxng_cache_ENGINES_CACHE.db'];
        const bad = await desc.waitReady(defaultConfig());
        assert.equal(bad.ok, false);
        assert.equal(bad.level, 'err');
        assert.match(bad.message, /sxng_cache_ENGINES_CACHE\.db.*did not load.*Web search is off/);
        searxngMod.cacheOnDisk = () => [];
        const good = await desc.waitReady(defaultConfig());
        assert.equal(good.ok, true);
        searxngMod.waitForSearxng = async () => ({ up: false, jsonOk: false });
        searxngMod.cacheOnDisk = () => { throw new Error('not read when SearXNG is not up'); };
        assert.equal((await desc.waitReady(defaultConfig())).level, 'warn');
    } finally { searxngMod.waitForSearxng = real.wait; searxngMod.cacheOnDisk = real.disk; }
});

test('private farm: plugins bind loopback and advertise loopback URLs (FA-4)', () => {
    const { serviceHosts, primaryAddress } = require('../src/net');
    const searxngMod = require('../src/searxng');
    const extractMod = require('../src/extract');
    const kokoroMod = require('../src/kokoro');
    // The spy spawns nothing, but spawnExtract and clearWork empty this checkout's real reader folder: a scratch farm
    // running from it then answered every document 500 (night n31, 02:24). Put it back as it was.
    const hadWork = fs.existsSync(extractMod.WORK);
    const spy = () => {
        const calls = [];
        const fn = (cmd, args, opts) => { calls.push({ cmd, args, opts }); return { pid: null, on() {}, stdout: null, stderr: null }; };
        fn.calls = calls;
        return fn;
    };
    const hostArg = (args) => args[args.indexOf('--host') + 1];
    for (const [proxyHost, want] of [['127.0.0.1', '127.0.0.1'], ['localhost', '127.0.0.1'], ['0.0.0.0', '0.0.0.0'], ['10.1.2.3', '10.1.2.3']]) {
        const c = defaultConfig();
        c.proxy.host = proxyHost;
        const s1 = spy(); searxngMod.spawnSearxng(c, s1);
        assert.equal(s1.calls[0].opts.env.SEARXNG_BIND_ADDRESS, want, `searxng on proxy.host=${proxyHost}`);
        // No search on the farm's disk (2026-12-07): SearXNG's caches in memory (the hook), its temp folder the farm's own.
        const sxEnv = s1.calls[0].opts.env;
        assert.equal(sxEnv.PYTHONPATH, searxngMod.HOOK, "the hook on SearXNG's PYTHONPATH");
        assert.ok(fs.existsSync(path.join(searxngMod.HOOK, 'sitecustomize.py')), 'the hook ships');
        assert.deepEqual([sxEnv.TMP, sxEnv.TEMP, sxEnv.TMPDIR], [searxngMod.TMP, searxngMod.TMP, searxngMod.TMP], "its temp folder the farm's own");
        const s2 = spy(); extractMod.spawnExtract(c, { key: 'k', model: 'm', ollamaUrl: 'http://127.0.0.1:11434/api/generate' }, s2);
        assert.equal(hostArg(s2.calls[0].args), want, `ocr on proxy.host=${proxyHost}`);
        // A kill skips the service's own cleanup, so it works in a folder the farm empties (LOG-2).
        assert.equal(s2.calls[0].opts.env.OCR_WORKDIR, extractMod.WORK);
        fs.mkdirSync(path.join(extractMod.WORK, 'lolocr_x'), { recursive: true });
        fs.writeFileSync(path.join(extractMod.WORK, 'lolocr_x', 'input.pdf'), 'a document');
        extractMod.clearWork();
        assert.equal(fs.existsSync(extractMod.WORK), false, 'stopped: no document stays on the farm');
        if (hadWork) fs.mkdirSync(extractMod.WORK, { recursive: true });
        const s3 = spy(); kokoroMod.spawnKokoro(c, { spawnFn: s3, espeak: '' });
        assert.equal(hostArg(s3.calls[0].args), want, `kokoro on proxy.host=${proxyHost}`);
    }
    // The farm's own health probes reach a specifically-bound plugin where it is.
    assert.equal(serviceHosts('10.1.2.3').probe, '10.1.2.3');
    assert.equal(serviceHosts('0.0.0.0').probe, '127.0.0.1');
    // lol up's banner names where the farm answers: a private (loopback) farm's log never names a LAN address (n° 33).
    const { bannerHosts } = require('../src/net');
    assert.deepEqual(bannerHosts('127.0.0.1', ['10.10.17.145']), ['127.0.0.1']);
    assert.deepEqual(bannerHosts('localhost', ['10.10.17.145']), ['127.0.0.1']);
    assert.deepEqual(bannerHosts('0.0.0.0', ['10.10.17.145', '192.168.1.2']), ['10.10.17.145', '192.168.1.2']);
    assert.deepEqual(bannerHosts('0.0.0.0', []), ['127.0.0.1']);
    assert.deepEqual(bannerHosts('10.1.2.3', ['10.10.17.145']), ['10.1.2.3']);
    // Private: the same-box client reads /lol/self over loopback and must be sent to
    // loopback — the LAN address would point it at ports nothing listens on.
    const c = defaultConfig();
    c.proxy.host = '127.0.0.1'; c.tts.enabled = true;
    const h = { searxngUp: true, ttsUp: true, extractUp: true, extractKey: 'k' };
    let snap = buildSnapshot(c, h);
    assert.equal(snap.searxngUrl, 'http://127.0.0.1:8888');
    assert.equal(snap.ttsUrl, 'http://127.0.0.1:8880/v1');
    assert.equal(snap.extract.url, 'http://127.0.0.1:8890');
    // Shared: unchanged — the primary LAN address.
    c.proxy.host = '0.0.0.0';
    snap = buildSnapshot(c, h);
    assert.equal(snap.searxngUrl, `http://${primaryAddress()}:8888`);
    assert.equal(snap.extract.url, `http://${primaryAddress()}:8890`);
});

test('no document stays on the farm: the reader\'s folder is emptied at its start, at its stop and after lol down\'s kill (LOG-2, 291fb0fc; night n° 49: each undone, no test failed)', () => {
    const extractMod = require('../src/extract');
    const hadWork = fs.existsSync(extractMod.WORK);   // this checkout's real folder (see FA-4 above): put back as it was
    const left = path.join(extractMod.WORK, 'lolocr_x');
    const leave = () => { fs.mkdirSync(left, { recursive: true }); fs.writeFileSync(path.join(left, 'input.pdf'), 'a document'); };
    try {
        leave();
        extractMod.spawnExtract(defaultConfig(), { key: 'k', model: 'm', ollamaUrl: 'http://127.0.0.1:11434/api/generate' }, () => ({ pid: null, on() {}, stdout: null, stderr: null }));
        assert.ok(!fs.existsSync(left), 'its start: what a killed run left is gone before it reads anything');
        leave();
        const ocr = require('../src/plugins/registry').DESCRIPTORS.find((d) => d.id === 'ocr');
        ocr.afterStop();
        assert.ok(!fs.existsSync(left), 'its stop from the panel (the registry\'s afterStop)');
        const down = fs.readFileSync(path.join(__dirname, '..', 'src', 'commands', 'down.js'), 'utf8');
        assert.ok(/await killTree\(rt\.extractPid\);[\s\S]{0,200}\n\s*require\('\.\.\/extract'\)\.clearWork\(\);/.test(down), 'lol down: after its kill, which skips the service\'s own cleanup');
    } finally {
        fs.rmSync(left, { recursive: true, force: true });
        if (hadWork) fs.mkdirSync(extractMod.WORK, { recursive: true });
    }
});

test('standby catalog edits leave the routing byte-identical (FA-5 no-restart guard)', () => {
    for (const engine of ['llamacpp', 'external']) {
        const c = defaultConfig();
        if (engine === 'llamacpp') c.llamacpp.enabled = true; else c.external.enabled = true;
        const before = toYaml(buildLitellmConfig(c));
        c.models = c.models.concat([{ id: 'qwen3:8b' }]);
        c.models = c.models.map((m) => ({ ...m, default: m.id === 'qwen3:8b' }));
        assert.equal(toYaml(buildLitellmConfig(c)), before, `${engine}: a pulled/default-changed standby model must not need a proxy restart`);
        assert.equal(ollamaServes(c), false);
    }
});

test('the farm advertises the Farm app release, not farm/package.json (FA-6)', () => {
    const { PKG_VERSION } = require('../src/snapshot');
    const prev = process.env.LOL_FARM_VERSION;
    try {
        process.env.LOL_FARM_VERSION = '0.0.39';
        assert.equal(buildSnapshot(defaultConfig(), {}).version, '0.0.39');
        delete process.env.LOL_FARM_VERSION;
        assert.equal(buildSnapshot(defaultConfig(), {}).version, PKG_VERSION, 'a bare CLI checkout falls back to package.json');
    } finally {
        if (prev === undefined) delete process.env.LOL_FARM_VERSION; else process.env.LOL_FARM_VERSION = prev;
    }
});

test('lol models add/rm patch only `models`, never the parsed defaults (FA-7)', () => {
    const modelsCmd = require('../src/commands/models');
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'lol-models-'));
    const p = path.join(dir, 'lol.config.json');
    const read = () => JSON.parse(fs.readFileSync(p, 'utf8'));
    try {
        fs.writeFileSync(p, JSON.stringify({ models: [{ id: 'gemma4:12b', default: true }] }));
        assert.equal(modelsCmd.add('qwen3:8b', p), 0);
        assert.deepEqual(Object.keys(read()), ['models'], 'no default may be frozen into the file');
        assert.deepEqual(read().models.map((m) => m.id), ['gemma4:12b', 'qwen3:8b']);
        assert.equal(modelsCmd.remove('qwen3:8b', p), 0);
        assert.deepEqual(Object.keys(read()), ['models']);
        assert.deepEqual(read().models.map((m) => m.id), ['gemma4:12b']);
        // A file with no catalog: add keeps the default catalog it was serving.
        fs.writeFileSync(p, JSON.stringify({ name: 'X' }));
        assert.equal(modelsCmd.add('qwen3:8b', p), 0);
        assert.deepEqual(Object.keys(read()).sort(), ['models', 'name']);
        assert.deepEqual(read().models.map((m) => m.id), [defaultConfig().models[0].id, 'qwen3:8b']);
    } finally {
        fs.rmSync(dir, { recursive: true, force: true });
    }
});

test('deriving a source model never ships num_ctx:"auto" (FA-8)', () => {
    const c = defaultConfig();   // ollama.contextLength = 'auto'
    const m = { id: 'mine', source: 'hf.co/unsloth/X-GGUF:Q4_K_M' };
    const p = ollama.deriveParams(c, m);
    assert.ok(!Object.values(p).includes('auto'), 'the string must never reach /api/create');
    assert.ok(!('num_ctx' in p), 'the routed per-request num_ctx governs instead');
    c.ollama.contextLength = 32768;
    assert.equal(ollama.deriveParams(c, m).num_ctx, 32768, 'a pinned number still bakes in');
    assert.equal(ollama.deriveParams(c, { ...m, params: { num_ctx: 8192 } }).num_ctx, 8192, "the entry's own num_ctx wins");
});

test('pressure eviction covers any non-Ollama engine (external too)', () => {
    const base = { vramUsedGb: 11.5, vramTotalGb: 12, gpuUtil: 3, loadedCount: 1 };
    assert.equal(perfMod.shouldEvictOllama({ ...base, otherEngineOn: true }), true);
    assert.equal(perfMod.shouldEvictOllama({ ...base, otherEngineOn: false }), false);
    assert.equal(perfMod.shouldEvictOllama({ ...base, llamacppOn: true }), true, 'the older name still works');
});

test('stt plugin: faster-whisper pinned (no torch), bound like the others, key and model in env, advertised only when up (plan v2 §3.3)', () => {
    const sttMod = require('../src/stt');
    assert.match(sttMod.depsSignature(), /faster-whisper=1\.2\.1/, 'the version Open WebUI pins');
    const c = defaultConfig();
    assert.deepEqual([c.stt.enabled, c.stt.port, c.stt.device, c.stt.model, c.stt.threads, c.stt.maxMb], [false, 8892, 'auto', 'auto', 4, 25]);
    sttMod.resolveStt(c, { gpu: 'Unknown GPU' });
    for (const [proxyHost, want] of [['127.0.0.1', '127.0.0.1'], ['0.0.0.0', '0.0.0.0']]) {
        c.proxy.host = proxyHost;
        const calls = [];
        sttMod.spawnStt(c, { key: 'kk' }, (cmd, args, opts) => { calls.push({ args, opts }); return { pid: null, on() {} }; });
        assert.equal(calls[0].args[calls[0].args.indexOf('--host') + 1], want, `stt on proxy.host=${proxyHost}`);
        assert.ok(calls[0].args.includes('--no-access-log'));
        assert.equal(calls[0].opts.env.STT_API_KEY, 'kk');
        assert.equal(calls[0].opts.env.STT_MODEL, 'small');
    }
    const on = defaultConfig(); on.stt.enabled = true;
    assert.equal(buildSnapshot(on, { proxyUp: true, hostsUp: 1 }).stt, null, 'not advertised until it is up');
    assert.match(buildSnapshot(on, { proxyUp: true, hostsUp: 1, sttUp: true, sttKey: 'kk' }).stt.url, /:8892$/);
    assert.equal(buildSnapshot(defaultConfig(), { proxyUp: true, hostsUp: 1, sttUp: true, sttKey: 'kk' }).stt, null, 'off in the config: never advertised');
});

test('stt on the GPU (owner, 2026-10-09): CUDA on an NVIDIA farm with large-v3-turbo, the CPU with "small" otherwise, its libraries from the venv, its GPU memory counted', () => {
    const sttMod = require('../src/stt');
    const os = require('os');
    const NV = { gpu: 'NVIDIA RTX PRO 6000 Blackwell Workstation Edition' };
    assert.equal(sttMod.cudaPossible(NV, 'win32', 'x64'), true);
    assert.equal(sttMod.cudaPossible(NV, 'linux', 'x64'), true);
    assert.equal(sttMod.cudaPossible(NV, 'linux', 'arm64'), false, 'a DGX Spark: the arm64 wheel of CTranslate2 has no CUDA');
    assert.equal(sttMod.cudaPossible(NV, 'darwin', 'arm64'), false);
    assert.equal(sttMod.cudaPossible({ gpu: 'Unknown GPU' }, 'win32', 'x64'), false, 'no NVIDIA GPU');
    const at = (hw, stt = {}, platform = 'win32', arch = 'x64') => { const c = defaultConfig(); Object.assign(c.stt, stt); sttMod.resolveStt(c, hw, platform, arch); return c; };
    assert.deepEqual([at(NV).stt.device, at(NV).stt.model], ['cuda', 'large-v3-turbo'], 'auto with a GPU');
    assert.deepEqual([at({ gpu: 'Unknown GPU' }).stt.device, at({ gpu: 'Unknown GPU' }).stt.model], ['cpu', 'small'], 'auto without');
    assert.deepEqual([at(NV, { device: 'cpu' }).stt.device, at(NV, { device: 'cpu' }).stt.model], ['cpu', 'small'], 'an operator who keeps the GPU for the engine');
    assert.equal(at(NV, { model: 'medium' }).stt.model, 'medium', 'a model the operator named is kept');
    // The install: pinned, PyAV below 19 (it broke faster-whisper 1.2.1), the CUDA wheels only for the GPU.
    assert.match(sttMod.depsSignature('cpu', 'win32'), /av=18\.1\.0/);
    assert.ok(!/nvidia/.test(sttMod.depsSignature('cpu', 'win32')), 'a CPU farm downloads no CUDA');
    assert.match(sttMod.depsSignature('cuda', 'win32'), /nvidia-cublas-cu12/);
    assert.ok(!/cudnn/.test(sttMod.depsSignature('cuda', 'win32')), 'Windows: cuBLAS alone (measured)');
    assert.match(sttMod.depsSignature('cuda', 'linux'), /nvidia-cudnn-cu12/);
    assert.notEqual(sttMod.depsSignature('cuda', 'win32'), sttMod.depsSignature('cpu', 'win32'), 'turning the GPU on installs its libraries');
    // The service is told the device, the model, its number format and the CPU model it falls back to.
    const c = at(NV, { enabled: true });
    const calls = [];
    sttMod.spawnStt(c, { key: 'kk' }, (cmd, args, opts) => { calls.push(opts.env); return { pid: null, on() {} }; });
    assert.deepEqual([calls[0].STT_DEVICE, calls[0].STT_MODEL, calls[0].STT_COMPUTE, calls[0].STT_CPU_MODEL], ['cuda', 'large-v3-turbo', 'int8_float16', 'small']);
    assert.equal(calls[0].STT_MODELS_DIR, sttMod.modelsDir(), 'the model downloads into farm/.stt (or the farm\'s model folder): rm -rf is a full uninstall');
    const cpu = at({ gpu: 'Unknown GPU' }, { enabled: true }); const cpuCalls = [];
    sttMod.spawnStt(cpu, { key: 'kk' }, (cmd, args, opts) => { cpuCalls.push(opts.env); return { pid: null, on() {} }; });
    assert.deepEqual([cpuCalls[0].STT_DEVICE, cpuCalls[0].STT_COMPUTE, cpuCalls[0].STT_CUDA_LIBS], ['cpu', 'int8', '']);
    // The CUDA wheels' folders, on Windows and on Linux.
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'lol-stt-'));
    try {
        fs.mkdirSync(path.join(tmp, 'win', 'Lib', 'site-packages', 'nvidia', 'cublas', 'bin'), { recursive: true });
        assert.deepEqual(sttMod.cudaLibDirs(path.join(tmp, 'win'), 'win32'), [path.join(tmp, 'win', 'Lib', 'site-packages', 'nvidia', 'cublas', 'bin')]);
        for (const n of ['cublas', 'cudnn']) fs.mkdirSync(path.join(tmp, 'lin', 'lib', 'python3.12', 'site-packages', 'nvidia', n, 'lib'), { recursive: true });
        assert.equal(sttMod.cudaLibDirs(path.join(tmp, 'lin'), 'linux').length, 2);
        assert.deepEqual(sttMod.cudaLibDirs(path.join(tmp, 'none'), 'linux'), []);
        // The model on disk (download_root's layout), which lets a GPU start come before the engine sizes its memory.
        const snap = path.join(tmp, 'm', 'models--mobiuslabsgmbh--faster-whisper-large-v3-turbo', 'snapshots', 'abc');
        fs.mkdirSync(snap, { recursive: true });
        assert.equal(sttMod.modelOnDisk('large-v3-turbo', path.join(tmp, 'm')), false, 'a half download');
        fs.writeFileSync(path.join(snap, 'model.bin'), 'x');
        assert.equal(sttMod.modelOnDisk('large-v3-turbo', path.join(tmp, 'm')), true);
        assert.equal(sttMod.modelOnDisk('small', path.join(tmp, 'm')), false);
    } finally { fs.rmSync(tmp, { recursive: true, force: true }); }
    const svc = makeServices().find((s) => s.id === 'stt');
    assert.equal(svc.isEarly(cpu), false, 'on the CPU it never starts before the engine');
    assert.equal(svc.isLate(cpu), true);
    // Its GPU memory: kept out of the Automatic memory of vLLM while it is on, on the GPU, and not running yet.
    assert.equal(sttMod.reserveGib(c), sttMod.RESERVE_GIB);
    assert.equal(sttMod.reserveGib(cpu), 0, 'the CPU holds no GPU memory');
    assert.equal(sttMod.reserveGib(at(NV)), 0, 'off: nothing kept');
    const up = fs.readFileSync(path.join(__dirname, '..', 'src', 'commands', 'up.js'), 'utf8');
    assert.ok(up.includes('const sttReserveGib = () => (!svcById.stt.up ? sttMod.reserveGib(config) : 0);'), 'only while it is not running: then its memory is already taken');
    assert.ok(up.indexOf('sttMod.resolveStt(config, hw);') < up.indexOf('if (!svc.enabled(config) || !svc.isEarly(config)) continue;'), 'resolved before the early plugins start');
    const st = V.parseStatus(['home=/home/me', 'arch=x86_64', `gpu=${PRO}, 97887, 95272, 12.0`, 'mem_total_kb=98875528', 'mem_available_kb=91993964',
        'disk_free_kb=600000000', 'install=/home/me/lol-vllm 0.30.0', 'model=Qwen3.6-35B-A3B-NVFP4 22880000 vision=1 native=262144 partial=0'].join('\n'));
    const v = defaultConfig(); v.vllm.enabled = true;
    const mem = { unified: false, totalGib: 95.59, freeGib: 93.04 };
    const both = V.planFor(v, st, mem, { embedReserveGib: 1.5, sttReserveGib: sttMod.RESERVE_GIB });
    assert.deepEqual([both.kvGib, both.kvWhy.sttReserveGib], [48, sttMod.RESERVE_GIB], 'RTX PRO 6000: 52 → 50 GB with document search, 48 with speech to text too');
    // Its own share, named in the sentence and counted by the "too small" check (both named document search only).
    assert.ok(V.poolGib({ totalGib: 95.59, freeGib: 20, weightsGib: 20.37, ocrReserveGib: 9, embedReserveGib: 1.5, sttReserveGib: 2, marginPct: 8 }).reason
        .includes('document search (1.5 GB), speech to text (2 GB) and a safety margin'));
    const fitNoStt = V.gpuFit(v, 24).needGib;
    const vs = { ...v, stt: { ...v.stt, enabled: true, device: 'cuda' } };
    assert.ok(Math.abs(V.gpuFit(vs, 24).needGib - fitNoStt - sttMod.RESERVE_GIB / (1 - v.vllm.marginPct / 100)) < 1e-9, 'an empty card must hold it beside vLLM too');
    assert.equal(V.gpuFit({ ...v, stt: { ...v.stt, enabled: true, device: 'cpu' } }, 24).needGib, fitNoStt, 'on the CPU it takes no GPU memory');
    // Advertised with the model it loaded, which Open WebUI names in its requests.
    const on = at(NV, { enabled: true });
    assert.equal(buildSnapshot(on, { proxyUp: true, hostsUp: 1, sttUp: true, sttKey: 'kk', sttModel: 'small' }).stt.model, 'small', 'after a GPU fallback: the CPU model');
    assert.equal(buildSnapshot(on, { proxyUp: true, hostsUp: 1, sttUp: true, sttKey: 'kk' }).stt.model, 'large-v3-turbo');
    // What /health says, for the log line of the farm.
    assert.deepEqual(sttMod.healthInfo({ body: '{"ready":true,"model":"small","device":"cpu","fallback":"RuntimeError: cublas"}' }), { device: 'cpu', model: 'small', fallback: 'RuntimeError: cublas' });
});

test('classify plugin: pinned CPU install, bound like the others, key in env, advertised only when up (plan v2 §3.2)', () => {
    const classifyMod = require('../src/classify');
    assert.match(classifyMod.depsSignature(), /laya=0\.3\.20/, 'Laya pinned');
    assert.match(classifyMod.depsSignature(), /torch=cpu/, 'torch from the CPU index');
    const c = defaultConfig();
    assert.deepEqual([c.classify.enabled, c.classify.port, c.classify.threads, c.classify.maxItems], [false, 8891, 4, 200]);
    for (const [proxyHost, want] of [['127.0.0.1', '127.0.0.1'], ['0.0.0.0', '0.0.0.0']]) {
        c.proxy.host = proxyHost;
        const calls = [];
        classifyMod.spawnClassify(c, { key: 'kk' }, (cmd, args, opts) => { calls.push({ args, opts }); return { pid: null, on() {} }; });
        assert.equal(calls[0].args[calls[0].args.indexOf('--host') + 1], want, `classify on proxy.host=${proxyHost}`);
        assert.ok(calls[0].args.includes('--no-access-log'), 'no request lines in the log');
        assert.equal(calls[0].opts.env.CLASSIFY_API_KEY, 'kk');
        assert.equal(calls[0].opts.env.CLASSIFY_THREADS, '4');
    }
    const on = defaultConfig(); on.classify.enabled = true;
    assert.equal(buildSnapshot(on, { proxyUp: true, hostsUp: 1 }).classify, null, 'not advertised until it is up');
    const snap = buildSnapshot(on, { proxyUp: true, hostsUp: 1, classifyUp: true, classifyKey: 'kk' });
    assert.deepEqual(Object.keys(snap.classify).sort(), ['key', 'maxItems', 'url']);
    assert.match(snap.classify.url, /:8891$/);
    // Review 2026-11-29 L14: what one call takes rides the entry, so a box refuses the farm's own number.
    assert.equal(snap.classify.maxItems, 200, 'the default');
    on.classify.maxItems = 600;
    assert.equal(buildSnapshot(on, { proxyUp: true, hostsUp: 1, classifyUp: true, classifyKey: 'kk' }).classify.maxItems, 600, 'a farm set higher says so');
    assert.equal(buildSnapshot(defaultConfig(), { proxyUp: true, hostsUp: 1, classifyUp: true, classifyKey: 'kk' }).classify, null, 'off in the config: never advertised');
});

// CLASSIFY_VLLM_PLAN (approved 2026-11-26): the service asks the farm's own vLLM (its decision endpoint) when it serves
// Qwen3.6 or Qwen3.8, else Laya answers as before. The service's own functions, run by the Classify venv's Python
// against a fake vLLM in this process (no Laya loaded); skipped where that venv is not installed.
test('Classify: the farm\'s vLLM answers when it serves Qwen3.6 or Qwen3.8, through its decision endpoint, else nobody but Laya (CLASSIFY_VLLM_PLAN)', async () => {
    const classifyMod = require('../src/classify');
    const env = [];
    classifyMod.spawnClassify(defaultConfig(), { key: 'kk' }, (cmd, args, opts) => { env.push(opts.env); return { pid: null, on() {} }; });
    assert.equal(env[0].CLASSIFY_VLLM_URL, 'http://127.0.0.1:8100', 'the farm\'s vLLM relay, on loopback');
    const py = path.join(__dirname, '..', '.classify', 'venv', process.platform === 'win32' ? 'Scripts/python.exe' : 'bin/python');
    if (!fs.existsSync(py)) return 'skip';
    const http = require('http');
    const { execFile } = require('child_process');
    const fake = { served: 'qwen3.6-35b-a3b', failAfter: Infinity, bodies: [] };
    const srv = http.createServer((req, res) => {
        let raw = '';
        req.on('data', (c) => { raw += c; });
        req.on('end', () => {
            const send = (o) => { res.writeHead(200, { 'content-type': 'application/json' }); res.end(JSON.stringify(o)); };
            if (req.url === '/v1/models') return send({ object: 'list', data: [{ id: fake.served }] });
            if (req.url === '/v1/systemone') {
                const b = JSON.parse(raw);
                fake.bodies.push(b);
                if (fake.bodies.length > fake.failAfter) { res.writeHead(500); return res.end(); }
                const choice = /goal|cup/.test(b.state) ? 'sport' : 'politics';
                return send({ answers: { q: { choice, confidence: 0.912345, probabilities: { sport: choice === 'sport' ? 0.95 : 0.05, politics: choice === 'sport' ? 0.05 : 0.95 } } }, diagnostics: { q: { label_mass: 0.96 } } });
            }
            res.writeHead(404); res.end();
        });
    });
    await new Promise((r) => srv.listen(0, '127.0.0.1', r));
    const url = `http://127.0.0.1:${srv.address().port}`;
    const snippet = [
        'import sys, json, asyncio',
        `sys.path.insert(0, ${JSON.stringify(path.join(__dirname, '..', 'src', 'pysvc'))})`,
        'import classify_server as c',
        "items = ['A late goal wins the cup'] * 9 + ['The vote on the budget', {'title': 'cup final'}]",
        'm = c._vllm_model()',
        "a = asyncio.run(c._vllm_answers(None, m, items, 'Which section?', {'sport': 'sport', 'politics': 'Politics and elections'})) if m else None",
        "print(json.dumps({'model': m, 'answers': a}))",
    ].join('\n');
    const run = (vllmUrl) => new Promise((resolve) => execFile(py, ['-I', '-c', snippet], { env: { ...process.env, CLASSIFY_VLLM_URL: vllmUrl }, timeout: 30000 },
        (err, stdout, stderr) => resolve(err ? { err: String(stderr || err.message) } : JSON.parse(stdout.trim().split('\n').pop()))));
    try {
        const r = await run(url);
        assert.ok(!r.err, r.err);
        assert.equal(r.model, 'qwen3.6-35b-a3b');
        assert.equal(r.answers.length, 11, 'every item answered, 8 at a time');
        assert.deepEqual(r.answers.map((a) => a.choice), [...Array(9).fill('sport'), 'politics', 'sport']);
        assert.deepEqual(r.answers[0], { choice: 'sport', confidence: 0.9123, probabilities: { sport: 0.95, politics: 0.05 } }, "Laya's shape");
        const b = fake.bodies[0];
        assert.deepEqual(b.questions.q, { type: 'choice', instructions: 'Which section?', criteria: { sport: null, politics: 'Politics and elections' } }, 'a bare label stays bare, as measured');
        assert.deepEqual([b.model, b.chat_template_kwargs], ['qwen3.6-35b-a3b', { enable_thinking: false }]);
        assert.ok(fake.bodies.some((x) => x.state === '{"title": "cup final"}'), 'an object item is read as its JSON');
        fake.served = 'qwen3.8-27b-nvfp4';
        assert.equal((await run(url)).model, 'qwen3.8-27b-nvfp4');
        fake.served = 'gemma-4-26b'; fake.bodies.length = 0;
        assert.deepEqual(await run(url), { model: null, answers: null }, 'Gemma 4: not asked (sure of nearly everything)');
        assert.equal(fake.bodies.length, 0);
        fake.served = 'qwen3.6-35b-a3b'; fake.failAfter = 3;
        assert.equal((await run(url)).answers, null, 'one item failing: Laya answers them all');
        assert.deepEqual(await run('http://127.0.0.1:9'), { model: null, answers: null }, 'no vLLM answering: Laya');
        assert.deepEqual(await run(''), { model: null, answers: null }, 'no vLLM given: Laya');
    } finally { srv.close(); }
    const server = fs.readFileSync(path.join(__dirname, '..', 'src', 'pysvc', 'classify_server.py'), 'utf8');
    const flow = server.slice(server.indexOf('model = await asyncio.to_thread(_vllm_model)'), server.indexOf('router = state["router"]'));
    assert.ok(flow.includes('if got is not None:') && flow.includes('"model": model'), 'the reply names who answered; a failed vLLM read falls through to Laya');
});

// ---- document search (owner, 2026-10-08: EmbeddingGemma 2 on the farm, src/embed.js) -------------------------
const embedMod = require('../src/embed');

test('document search: one pinned model, its contract, and llama-server run with no way to keep or show a text', () => {
    const M = embedMod.MODEL;
    assert.deepEqual([M.id, M.dims, M.contract, M.queryPrefix, M.docPrefix], ['embeddinggemma-2', 768, 'embeddinggemma-2/768/v1', 'task: search result | query: ', 'title: none | text: ']);
    assert.match(M.url, /^https:\/\/huggingface\.co\/ggml-org\/embeddinggemma-2-GGUF\/resolve\/[0-9a-f]{40}\/embeddinggemma-2-BF16\.gguf$/, 'ggml-org\'s own conversion, pinned to a revision');
    assert.match(M.sha256, /^[0-9a-f]{64}$/, 'and by its sha256');
    const c = defaultConfig();
    assert.deepEqual([c.embed.enabled, c.embed.port], ['auto', 8894]);
    for (const [proxyHost, want] of [['127.0.0.1', '127.0.0.1'], ['0.0.0.0', '0.0.0.0'], ['10.0.0.5', '10.0.0.5']]) {
        c.proxy.host = proxyHost;
        const args = embedMod.argsFor(c);
        assert.equal(args[args.indexOf('--host') + 1], want, `bound where proxy.host says (${proxyHost})`);
    }
    const args = embedMod.argsFor(c);
    const val = (f) => args[args.indexOf(f) + 1];
    for (const f of ['--embeddings', '--no-webui', '--no-slots']) assert.ok(args.includes(f), f);
    assert.deepEqual([val('--alias'), val('--port'), val('--cache-ram'), val('--parallel'), val('--ctx-size'), val('--ubatch-size')], ['embeddinggemma-2', '8894', '0', '8', '16384', '2048']);
    assert.match(val('--model'), /embeddinggemma-2-BF16\.gguf$/);
    assert.ok(!args.some((a) => /api-key|slot-save|log-prompts|metrics|props/.test(a)), 'no key in the process list, no saved slots, no prompt log, no extra endpoints');
    // The farm's log drops llama-server's three lines per text (600 for a 50-page document), keeps the rest.
    const skip = makeServices().find((s) => s.id === 'embed').desc.logSkip;
    for (const l of ['0.52.781.843 I slot launch_slot_: id  6 | task 2 | processing task, is_child = 0', '0.01.839.068 I slot      release: id  7 | task 0 | stop processing: n_tokens = 19, truncated = 0', '0.52.781.833 I slot get_availabl: id  6 | task -1 | selected slot by LRU, t_last = -1',
        '0.33.885.939 I slot       select: id  0 | task -1 | selected slot by LRU, n_tokens = 0, t_last = 33294569']) assert.ok(skip.test(l), l);   // b12774's name (2026-12-07)
    for (const l of ['0.04.676.281 E srv    send_error: task id = 10, error: input (3209 tokens) is too large to process. increase the physical batch size (current batch size: 2048)', '0.02.164.612 I srv  llama_server: listening on http://127.0.0.1:18894']) assert.ok(!skip.test(l), l);
    // SearXNG logs an engine's HTTP error with the URL it asked, the person's search inside: the farm keeps no query.
    const sx = makeServices().find((s) => s.id === 'websearch').desc.logSkip;
    assert.ok(sx.test("ERROR:searx.engines.bing: requests exception (search duration : 0.2 s) : Server error '503 Service Unavailable' for url 'https://www.bing.com/search?q=my+salary'"), 'the error line');
    assert.ok(sx.test("httpx.HTTPStatusError: Client error '400 Bad Request' for url 'https://fr.wikipedia.org/api/rest_v1/page/summary/my%20salary'"), 'the traceback\'s last line');
    // A request that failed before any answer (searx/network/network.py:258), seen by nothing-kept.real.js (2026-12-07).
    assert.ok(sx.test('2026-12-07 10:31:19,087 WARNING:searx.network.mojeek: HTTP Request failed: GET https://www.mojeek.com/search?q=my+salary&safe=1'), 'the network\'s failed request');
    assert.ok(!sx.test('Traceback (most recent call last):') && !sx.test('ERROR:searx.engines.bing: engine timeout'), 'the lines that name the engine stay');
    // The key rides LLAMA_API_KEY; the box's own LLAMA_* variables (which set llama-server's flags) never reach it.
    const calls = [];
    const saved = process.env.LLAMA_ARG_LOG_PROMPTS_DIR;
    process.env.LLAMA_ARG_LOG_PROMPTS_DIR = 'prompts-leak';
    try { embedMod.spawnEmbed(c, { key: 'kk' }, (cmd, a, opts) => { calls.push({ cmd, a, opts }); return { pid: null, on() {} }; }); }
    finally { if (saved === undefined) delete process.env.LLAMA_ARG_LOG_PROMPTS_DIR; else process.env.LLAMA_ARG_LOG_PROMPTS_DIR = saved; }
    assert.equal(calls[0].opts.env.LLAMA_API_KEY, 'kk');
    assert.equal(calls[0].opts.env.LLAMA_ARG_LOG_PROMPTS_DIR, undefined, 'a LLAMA_ARG_* from the box is dropped');
    assert.ok(calls[0].opts.env.PATH || calls[0].opts.env.Path, 'the rest of the environment stays');
    assert.equal(calls[0].cmd, path.join(require('../src/llamacpp').BIN_DIR, process.platform === 'win32' ? 'llama-server.exe' : 'llama-server'), 'the farm\'s own llama.cpp build');
    c.llamacpp.binDir = path.join(os.tmpdir(), 'my-llama');
    embedMod.spawnEmbed(c, { key: 'kk' }, (cmd) => { calls.push({ cmd }); return { pid: null, on() {} }; });
    assert.equal(calls[1].cmd, path.join(os.tmpdir(), 'my-llama', process.platform === 'win32' ? 'llama-server.exe' : 'llama-server'), 'or the folder a developer chose');
    // Strata on a small card fills it (2026-12-31: 6.8 GB of the 5.8 that document search and a screen leave of 8): the processor does this then.
    const seen = (cfg, gb) => { const ctx = makeServices().find((s) => s.id === 'embed').desc.makeCtx(cfg, { pluginKey: () => 'k', fillsCard: (x) => require('../src/strata').fillsCard(x, { vramGb: gb }) }); let env; embedMod.spawnEmbed(cfg, ctx, (cmd, a, o) => { env = o.env; return { pid: null, on() {} }; }); return [env.CUDA_VISIBLE_DEVICES === '-1', ctx.onCpu]; };
    const st = defaultConfig(); st.external = { ...st.external, enabled: true, strata: { root: 'C:/x', port: 8782 } };
    assert.deepEqual([seen(st, 8), seen(st, 12), seen({ ...st, external: { ...st.external, enabled: false } }, 8), seen(defaultConfig(), 8)], [[true, true], [false, false], [false, false], [false, false]]);
});

test('the farm\'s log: a child\'s line cut between two chunks is one line, so its skip pattern sees it whole (2026-12-07)', async () => {
    // test/nothing-kept.real.js found document search's per-text lines in the log: llama-server's lines arrived cut in
    // two, and neither half matched the plugin's logSkip.
    const log = require('../src/log');
    const out = []; const orig = console.log;
    console.log = (s) => out.push(String(s).replace(/\x1b\[[0-9;]*m/g, ''));
    try {
        const fwd = log.childPrefix('embed', / slot +(select|launch_slot_): /);
        fwd(Buffer.from('0.33.858.712 I '));
        fwd(Buffer.from('slot launch_slot_: id  5 | task 7 | processing task\r\n0.33.858.713 I slot       sel'));
        fwd(Buffer.from('ect: id  6 | task -1 | selected slot by LRU\nW srv load_model: a warning\n'));
        assert.deepEqual(out, ['[embed] W srv load_model: a warning'], 'the two cut lines skipped whole, the warning kept');
        fwd(Buffer.from('E a last line with no newline'));
        assert.equal(out.length, 1, 'a line with no newline yet waits for the rest');
        await new Promise((r) => setTimeout(r, 400));
        assert.deepEqual(out.slice(1), ['[embed] E a last line with no newline'], 'and is written once its stream is quiet');
        const lines = log.childPrefix('vllm');
        lines('one whole line'); lines('another');
        assert.deepEqual(out.slice(2), ['[vllm] one whole line', '[vllm] another'], 'a string is whole lines, written at once (vllm.js onLine)');
    } finally { console.log = orig; }
});

test('document search: available only from a llama.cpp that knows the model; automatic = on with an NVIDIA GPU', () => {
    const llamacpp = require('../src/llamacpp');
    const c = defaultConfig();
    const build = Number(llamacpp.PINNED_BUILD.slice(1));
    const a = embedMod.available(c);
    if (!llamacpp.supported()) assert.match(a.message, /no ready-made llama\.cpp/);
    else if (build < embedMod.MIN_BUILD) assert.equal(a.message, `Document search needs a newer llama.cpp than this farm has (${llamacpp.PINNED_BUILD}): it comes with a farm update.`);
    else assert.deepEqual(a, { ok: true, message: null });
    c.llamacpp.binDir = '/opt/llama';
    assert.deepEqual(embedMod.available(c), { ok: true, message: null }, 'a llama.cpp a developer chose is trusted');
    const gpu = { gpu: 'NVIDIA GeForce RTX 4070', vramGb: 12 };
    assert.equal(embedMod.autoEnabled(c, gpu), true);
    assert.equal(embedMod.autoEnabled(c, { gpu: 'Unknown GPU', vramGb: 0 }), false, 'no NVIDIA GPU: off');
    const r = defaultConfig(); r.llamacpp.binDir = '/opt/llama';
    assert.equal(embedMod.resolveEnabled(r, gpu), true);
    assert.equal(r.embed.enabled, true, 'resolved in memory');
    const off = defaultConfig(); off.embed.enabled = false; off.llamacpp.binDir = '/opt/llama';
    assert.equal(embedMod.resolveEnabled(off, gpu), false, 'an explicit choice stays');
    const up = fs.readFileSync(path.join(__dirname, '..', 'src', 'commands', 'up.js'), 'utf8');
    assert.ok(up.indexOf("embedMod.resolveEnabled(config, hw)") > up.indexOf('const hw = await detectHardware();'), 'resolved at boot, once the GPU is known');
    assert.match(fs.readFileSync(path.join(__dirname, '..', 'src', 'commands', 'install.js'), 'utf8'), /embed\.ensureEmbed\(config/, '`lol install` downloads it');
});

test('document search: its key is tied to the farm password; advertised with its contract only while it runs', async () => {
    const { pluginKey } = require('../src/identity');
    const file = path.join(os.tmpdir(), `lol-secret-embed-${process.pid}`);
    const rt = { pluginKey: (id, pw) => pluginKey(id, pw, file) };
    const svc = makeServices().find((s) => s.id === 'embed');
    try {
        const c = defaultConfig();
        const open = svc.desc.makeCtx(c, rt).key;
        assert.match(open, /^[0-9a-f]{48}$/);
        assert.equal(svc.desc.makeCtx(c, rt).key, open, 'the same on every start');
        c.proxy.masterKey = 'pw';
        assert.notEqual(svc.desc.makeCtx(c, rt).key, open, 'a password rotates it');
        assert.equal(svc.desc.makeCtx(c, rt).key, pluginKey('embed', 'pw', file));
    } finally { try { fs.unlinkSync(file); } catch { /* gone */ } }
    const on = defaultConfig(); on.embed.enabled = true;
    assert.equal(buildSnapshot(on, { proxyUp: true, hostsUp: 1 }).embed, null, 'not advertised until it is up');
    assert.equal(buildSnapshot(defaultConfig(), { proxyUp: true, hostsUp: 1, embedUp: true, embedKey: 'ek' }).embed, null, 'automatic, not resolved on: never advertised');
    const snap = buildSnapshot(on, { proxyUp: true, hostsUp: 1, embedUp: true, embedKey: 'ek' });
    assert.deepEqual(snap.embed, { url: snap.embed.url, key: 'ek', model: 'embeddinggemma-2', dims: 768, contract: 'embeddinggemma-2/768/v1' });
    assert.match(snap.embed.url, /^http:\/\/[^/]+:8894$/, 'no /v1: the client adds it');
    on.proxy.masterKey = 'pw';
    const keyed = buildSnapshot(on, { proxyUp: true, hostsUp: 1, embedUp: true, embedKey: 'ek' }).embed;
    assert.equal(keyed.key, null, 'a password: no key in clear');
    assert.match(keyed.keyId, /^[0-9a-f]{8}$/);
    const errs = schemaErrors(SNAPSHOT_SCHEMA, JSON.parse(JSON.stringify(buildSnapshot(on, { proxyUp: true, hostsUp: 1, embedUp: true, embedKey: 'ek' }))));
    assert.deepEqual(errs, [], 'the contract schema has it');
    const up = fs.readFileSync(path.join(__dirname, '..', 'src', 'commands', 'up.js'), 'utf8');
    assert.ok(/embed: liveHealth\.embedKey \|\| null/.test(up), '/lol/plugin-keys hands it to a client holding the password');
    assert.ok(/embedPid: svcById\.embed\.pid/.test(up) && /rt\.embedPid/.test(fs.readFileSync(path.join(__dirname, '..', 'src', 'commands', 'down.js'), 'utf8')), '`lol down` stops it');
});

test('document search: started before the engine sizes its memory, and kept out of vLLM\'s Automatic memory while it is not running', () => {
    const up = fs.readFileSync(path.join(__dirname, '..', 'src', 'commands', 'up.js'), 'utf8');
    const early = up.indexOf('if (!svc.enabled(config) || !svc.isEarly(config)) continue;');
    const llama = up.indexOf("if (engineOf(config) === 'llamacpp') {   // the engine that serves");
    const probe = up.indexOf("await resolveOllamaContext((what) => log.step(`Context: ${what} …`));");
    assert.ok(early > 0 && llama > early && probe > early, 'before llama.cpp measures the free memory and before Ollama\'s context probe');
    assert.ok(up.includes("${svcById.embed.up ? '|embed' : ''}"), 'an Ollama context measured without it is measured again with it');
    const svc = makeServices().find((s) => s.id === 'embed');
    const c = defaultConfig();
    assert.equal(svc.isEarly(c), embedMod.ready(c));
    assert.equal(svc.isLate(c), !embedMod.ready(c), 'a first download waits until the farm is public');
    // vLLM: the pool leaves its 1.5 GB while it is on and not running yet; up.js passes it at every plan.
    const st = V.parseStatus(['home=/home/me', 'arch=x86_64', `gpu=${PRO}, 97887, 95272, 12.0`, 'mem_total_kb=98875528', 'mem_available_kb=91993964',
        'disk_free_kb=600000000', 'install=/home/me/lol-vllm 0.30.0', 'model=Qwen3.6-35B-A3B-NVFP4 22880000 vision=1 native=262144 partial=0'].join('\n'));
    const v = defaultConfig(); v.vllm.enabled = true;
    const mem = { unified: false, totalGib: 95.59, freeGib: 93.04 };
    assert.equal(V.planFor(v, st, mem).kvGib, 52);
    const p = V.planFor(v, st, mem, { embedReserveGib: embedMod.RESERVE_GIB });
    assert.deepEqual([p.kvGib, p.kvWhy.embedReserveGib], [50, 1.5], 'RTX PRO 6000: 52 → 50 GB for conversations');
    assert.ok(V.poolGib({ totalGib: 95.59, freeGib: 20, weightsGib: 20.37, ocrReserveGib: 9, embedReserveGib: 1.5, marginPct: 8 }).reason
        .startsWith('The GPU has 20 GB free. After the model (20 GB), document reading (9 GB), document search (1.5 GB) and a safety margin'));
    assert.equal((up.match(/vllmMod\.planFor\(/g) || []).length, (up.match(/vllmMod\.planFor\([^\n]*pluginReserves\(\)\)/g) || []).length, 'every plan gets both shares');
    assert.ok(up.includes('const pluginReserves = () => ({ embedReserveGib: embedReserveGib(), sttReserveGib: sttReserveGib(), svgReserveGib: svgReserveGib() });') && up.includes('            embedReserveGib: embedReserveGib(),'), 'each its own share; the panel shows them');
    assert.ok(up.includes('svcById.embed.enabled(config) && !svcById.embed.up && !strataMod.fillsCard(config, hw) ? embedMod.RESERVE_GIB : 0'), 'only while it is not running: then its memory is already taken; nor beside a Strata that fills the card: it is on the processor');
    const fitOff = V.gpuFit(v, 24).needGib;
    v.embed.enabled = true;
    assert.ok(Math.abs(V.gpuFit(v, 24).needGib - fitOff - embedMod.RESERVE_GIB / (1 - v.vllm.marginPct / 100)) < 1e-9, 'an empty card must hold it beside vLLM too');
});

test('plugin keys are tied to the farm password: off the beacon when one is set, served to its holder only', async () => {
    const health = { proxyUp: true, hostsUp: 1, extractUp: true, extractKey: 'ek', classifyUp: true, classifyKey: 'ck', sttUp: true, sttKey: 'sk' };
    const open = defaultConfig(); open.classify.enabled = true; open.stt.enabled = true;
    const snapOpen = buildSnapshot(open, health);
    assert.deepEqual([snapOpen.extract.key, snapOpen.classify.key, snapOpen.stt.key], ['ek', 'ck', 'sk'], 'an open farm: the keys ride the snapshot as before');
    const keyed = defaultConfig(); keyed.classify.enabled = true; keyed.stt.enabled = true; keyed.proxy.masterKey = 'pw';
    const snapKeyed = buildSnapshot(keyed, health);
    assert.deepEqual([snapKeyed.extract.key, snapKeyed.classify.key, snapKeyed.stt.key], [null, null, null], 'a password: no key in clear');
    assert.match(snapKeyed.classify.keyId, /^[0-9a-f]{8}$/, 'a short non-secret id, so a client sees a new key');
    assert.notEqual(buildSnapshot(keyed, { ...health, classifyKey: 'ck2' }).classify.keyId, snapKeyed.classify.keyId, 'a new key changes it');
    assert.equal(snapOpen.classify.keyId, undefined, 'an open farm has the key itself');
    assert.ok(snapKeyed.extract.url && snapKeyed.classify.url && snapKeyed.stt.url, 'the services are still advertised');
    assert.ok(!JSON.stringify(snapKeyed).includes('"ek"'), 'nowhere in the snapshot');

    let password = 'pw';
    const server = startSelfServer({ httpPort: 0, getSnapshot: () => ({}), host: '127.0.0.1', getPluginKeys: () => ({ password, keys: { extract: 'ek', classify: 'ck', stt: null } }) });
    await new Promise((r) => { if (server.listening) r(); else server.once('listening', r); });
    const url = `http://127.0.0.1:${server.address().port}/lol/plugin-keys`;
    try {
        assert.equal((await fetch(url)).status, 401, 'no password → 401');
        assert.equal((await fetch(url, { headers: { authorization: 'Bearer nope' } })).status, 401, 'wrong password → 401');
        const ok = await fetch(url, { headers: { authorization: 'Bearer pw' } });
        assert.equal(ok.status, 200);
        assert.deepEqual(await ok.json(), { extract: 'ek', classify: 'ck', stt: null });
        password = 'rotated';
        assert.equal((await fetch(url, { headers: { authorization: 'Bearer pw' } })).status, 401, 'a changed password takes effect at once');
        password = null;
        assert.equal((await fetch(url, { headers: { authorization: 'Bearer pw' } })).status, 404, 'an open farm: the keys are in /lol/self');
    } finally { server.close(); }
});

test('plugin keys survive a farm restart, so no client restarts its Open WebUI (plan 0.3)', () => {
    const { pluginKey } = require('../src/identity');
    const file = path.join(os.tmpdir(), `lol-secret-test-${process.pid}`);
    try { fs.unlinkSync(file); } catch { /* fresh */ }
    const rt = { pluginKey: (id, pw) => pluginKey(id, pw, file), resolveOcrModel: () => 'gemma4:12b', isLocalHost: () => true, reachable: ['http://127.0.0.1:11434'] };
    const start = (password = null) => {
        const c = defaultConfig(); c.proxy.masterKey = password;
        return Object.fromEntries(makeServices().filter((s) => ['ocr', 'classify', 'stt'].includes(s.id))
            .map((s) => [s.id, s.desc.makeCtx(c, rt).key]));
    };
    try {
        const first = start();
        const second = start();   // the next `lol up`: a new process reads the same file
        assert.deepEqual(second, first, 'the same key for each plugin across starts');
        assert.equal(new Set(Object.values(first)).size, 3, 'one key per plugin');
        for (const k of Object.values(first)) assert.match(k, /^[0-9a-f]{48}$/);
        const keyed = defaultConfig(); keyed.proxy.masterKey = 'pw';
        const keyId = (k) => buildSnapshot(keyed, { proxyUp: true, hostsUp: 1, extractUp: true, extractKey: k }).extract.keyId;
        assert.deepEqual(start('pw'), start('pw'), 'with a password too, the same keys on every start');
        assert.equal(keyId(start('pw').ocr), keyId(start('pw').ocr), 'keyId stays put, so clients do not refetch');
        // A password set or changed gives new keys at the next start (review 2026-10-07): a device that read the
        // keys from the beacon while the farm was open, or that knew the old password, loses the plugins.
        const set = start('pw');
        const changed = start('pw2');
        for (const id of ['ocr', 'classify', 'stt']) {
            assert.notEqual(set[id], first[id], `${id}: setting a password rotates it`);
            assert.notEqual(changed[id], set[id], `${id}: changing it rotates it again`);
        }
        assert.notEqual(keyId(changed.ocr), keyId(set.ocr), 'and keyId changes, so a client holding the new password fetches again');
        assert.deepEqual(start(), first, 'back to no password: the open farm\'s keys');
        // An open farm keeps farm-v0.0.41's keys at the upgrade: no restart wave across the clients.
        const secret = fs.readFileSync(file, 'utf8').trim();
        assert.equal(first.ocr, require('crypto').createHmac('sha256', secret).update('ocr').digest('hex').slice(0, 48), 'open farm: the v0.0.41 derivation');
        fs.unlinkSync(file);
        assert.notEqual(start().ocr, first.ocr, 'deleting the secret rotates the keys');
    } finally { try { fs.unlinkSync(file); } catch { /* gone */ } }
});

test('panel: the password row says what it protects — the plugins too — and that old plugin access lasts until the farm restarts (review 2026-10-07)', () => {
    const render = loadPanel();
    const set = render(adminState({ requiresKey: true }));
    // OSC senders may still write under osc/… on a keyed farm (bus.js): the row says so (review 2026-11-05).
    assert.ok(set.includes('Protects chat (everything on /v1), document reading, document search, Classify, speech to text, the SVG tracer and the message bus (OSC tools may still send to osc/… topics without it).'), 'what it protects');
    assert.ok(set.includes('Web search, voice and discovery stay open on the LAN.'), 'what stays open');
    assert.ok(set.includes('When the password is set or changed, a device that could already use document reading, document search, Classify, speech to text or the SVG tracer keeps them until the farm restarts.'), 'a device that had the plugins keeps them until then');
    const open = render(adminState({ requiresKey: false }));
    assert.ok(open.includes('protects chat, document reading, document search, Classify, speech to text, the SVG tracer and the message bus, though OSC tools may still send to osc/… topics; web search, voice and discovery stay open'));
    for (const html of [set, open]) assert.ok(!/document reading( and|,) discovery stay open|document reading \/ discovery/.test(html), 'no longer says document reading stays open');
});

test('classify + stt start AFTER the farm is public, and their installs never block the event loop (rig, 2026-09-27)', () => {
    const svcs = makeServices();
    const c = defaultConfig();
    // "Its first download is ahead", whatever this machine downloaded before: an empty llama.cpp folder (a run of
    // vllm-lifecycle.js leaves document search's model in farm/.models, which made this test fail).
    c.llamacpp.binDir = fs.mkdtempSync(path.join(os.tmpdir(), 'lol-nobin-')); process.once('exit', () => fs.rmSync(c.llamacpp.binDir, { recursive: true, force: true }));
    assert.deepEqual(svcs.filter((s) => s.desc.late === true).map((s) => s.id), ['bus', 'comfyq', 'classify', 'svg'], 'the heavy first start is late, and the quick bus and ComfyQ\'s listener before it');
    assert.deepEqual(svcs.filter((s) => s.isLate(c)).map((s) => s.id), ['bus', 'comfyq', 'embed', 'classify', 'stt', 'svg'], 'document search too while its first download is ahead');
    const upSrc = fs.readFileSync(path.join(__dirname, '..', 'src', 'commands', 'up.js'), 'utf8');
    const boot = upSrc.indexOf('if (!svc.enabled(config) || svc.isLate(config) || svc.isEarly(config)) continue;');
    const late = upSrc.indexOf('if (!svc.isLate(config) || !svc.enabled(config)) continue;');
    const gate = upSrc.indexOf('seatGateServer = await startSeatGate(');
    assert.ok(boot > 0 && late > 0 && gate > 0, 'both loops and the seat gate are where they should be');
    assert.ok(boot < gate && gate < late, 'boot plugins before the seat gate; the late ones after it');
    // Kokoro, OCR and SearXNG too: Enable in the Plugins card and a preset's Apply run their install inside `lol up`
    // (Kokoro's torch is several GB), beside the seat gate, the beacon and the panel (review 2026-11-05).
    for (const f of ['classify', 'stt', 'kokoro', 'extract', 'searxng']) {
        const src = fs.readFileSync(path.join(__dirname, '..', 'src', `${f}.js`), 'utf8');
        assert.ok(!/execSync|execFileSync|spawnSync/.test(src), `${f}: nothing synchronous — a 1 GB pip install must not freeze the farm`);
        assert.ok(/function sh\([^)]*\) \{\n\s+return new Promise\(\(resolve, reject\) => \{\n\s+const child = spawn\(/.test(src), `${f}: sh() is a spawned shell`);
        const calls = (src.match(/\bsh\(/g) || []).length - 1;   // less the definition
        assert.ok(calls > 0 && (src.match(/await sh\(/g) || []).length === calls, `${f}: every install step is awaited`);
    }
    // llama.cpp's build is unpacked inside `lol up` too (document search's first start, a switch to llama.cpp).
    const lsrc = fs.readFileSync(path.join(__dirname, '..', 'src', 'llamacpp.js'), 'utf8');
    assert.ok(!/execSync|execFileSync|spawnSync/.test(lsrc), 'llamacpp: the ~600 MB unpack must not freeze the farm');
    assert.ok(lsrc.includes('await extract(got.path, BIN_DIR);'), 'llamacpp: the unpack is awaited');
    // Kokoro's start stays synchronous (the registry takes its child at once): the espeak path is read from the file
    // ensureKokoro writes, never asked of the venv's Python at spawn.
    const kokoroSrc = fs.readFileSync(path.join(__dirname, '..', 'src', 'kokoro.js'), 'utf8');
    const spawnBody = kokoroSrc.slice(kokoroSrc.indexOf('function spawnKokoro('), kokoroSrc.indexOf('function get('));
    assert.ok(/readTrim\(ESPEAK_FILE\)/.test(spawnBody) && !/execFileP|await /.test(spawnBody), 'spawnKokoro reads the saved espeak path');
    assert.equal((kokoroSrc.match(/await saveEspeakLibrary\(\);/g) || []).length, 2, 'ensureKokoro saves it on both paths (installed, and a fresh install)');
    // `lol down` from another shell stops them: their pids are recorded (again once a late one is up).
    assert.ok(/classifyPid: svcById\.classify\.pid/.test(upSrc) && /sttPid: svcById\.stt\.pid/.test(upSrc), 'recorded in the runtime');
    assert.ok(upSrc.indexOf('recordRuntime = writeRuntimeState') > 0 && /recordRuntime\(\);/.test(upSrc), 'a late plugin re-records');
    const downSrc = fs.readFileSync(path.join(__dirname, '..', 'src', 'commands', 'down.js'), 'utf8');
    assert.ok(/rt\.classifyPid/.test(downSrc) && /rt\.sttPid/.test(downSrc), 'lol down stops them');
});

test('classify + stt waits: end early when the child exits or the model failed to load (critic M2)', async () => {
    const http = require('http');
    for (const mod of [require('../src/classify'), require('../src/stt')]) {
        const wait = mod.waitForClassify || mod.waitForStt;
        assert.equal(mod.loadError({ status: 503, body: '{"ready":false,"error":null}' }), null, 'still loading: keep waiting');
        assert.equal(mod.loadError({ status: 503, body: '{"ready":false,"error":"OSError: no weights"}' }), 'OSError: no weights');
        assert.equal(mod.loadError({ status: 200, body: '{"ready":true}' }), null);
        let t0 = Date.now();
        assert.deepEqual(await wait(1, 60000, '127.0.0.1', () => true), { up: false }, 'a dead child ends the wait');
        assert.ok(Date.now() - t0 < 1000);
        const srv = http.createServer((req, res) => { res.writeHead(503, { 'Content-Type': 'application/json' }); res.end('{"ready":false,"error":"boom"}'); });
        await new Promise((r) => srv.listen(0, '127.0.0.1', r));
        try {
            t0 = Date.now();
            assert.deepEqual(await wait(srv.address().port, 60000), { up: false, error: 'boom' }, 'a load error ends the wait');
            assert.ok(Date.now() - t0 < 2000);
        } finally { srv.close(); }
    }
});

test('svg plugin (SVG_TRACE_PLAN): off, its ports; its share of the GPU only while on; its vLLM without remote code, as an instance with the hook; weights outside hf/', () => {
    const svgMod = require('../src/svg');
    const V = require('../src/vllm');
    const c = defaultConfig();
    assert.deepEqual([c.svg.enabled, c.svg.port, c.svg.vllmPort], [false, 8895, 8101]);
    assert.throws(() => ConfigSchema.parse({ svg: { enabeld: true } }), /enabeld|Unrecognized/, 'a typo is said, not dropped');
    assert.equal(svgMod.reserveGib(c), 0, 'off: nothing kept');
    c.svg.enabled = true;
    assert.equal(svgMod.reserveGib(c), 10, 'on: ~10 GiB (step 0: 9.8 after two at once)');
    // The engine's pool and the fit keep that share while it is not running yet.
    assert.equal(V.poolGib({ totalGib: 95.6, freeGib: 70, weightsGib: 20, ocrReserveGib: 9 }).gib - V.poolGib({ totalGib: 95.6, freeGib: 70, weightsGib: 20, ocrReserveGib: 9, svgReserveGib: 10 }).gib, 10);
    assert.match(V.poolGib({ totalGib: 95.6, freeGib: 40, weightsGib: 20, ocrReserveGib: 9, svgReserveGib: 10, personGib: 2 }).reason, /the SVG tracer \(10 GB\)/);
    const off = defaultConfig();
    assert.ok(V.gpuFit(c, 96).needGib - V.gpuFit(off, 96).needGib > 10, 'gpuFit counts it (over the margin)');
    // Its vLLM: the step-0 flags, never --trust-remote-code (none of the repository's Python runs), as an instance.
    const a = svgMod.ARGV;
    assert.ok(!a.includes('--trust-remote-code'));
    for (const [flag, v] of [['--max-model-len', '32768'], ['--max-num-seqs', '2'], ['--max-num-batched-tokens', '2048'], ['--kv-cache-memory-bytes', String(Math.round(1.9 * 2 ** 30))]]) assert.equal(a[a.indexOf(flag) + 1], v, flag);
    assert.deepEqual([svgMod.ENV.LOL_VLLM_INSTANCE, svgMod.ENV.LOL_VLLM_HOOK], ['svg', 'svg_hook']);
    assert.ok(fs.existsSync(path.join(__dirname, '..', 'vllm', 'svg_hook', 'sitecustomize.py')), 'the hook beside serve.sh');
    assert.equal(svgMod.weightsDir('/home/x/lol-vllm'), '/home/x/lol-vllm/plugins/svg/Unlimited-SVG');
    assert.ok(!svgMod.weightsDir('/r').includes('/hf/'), 'status.sh lists <root>/hf/* as the engine\'s models');
    assert.deepEqual([svgMod.supported('win32', 'x64'), svgMod.supported('linux', 'x64'), svgMod.supported('linux', 'arm64')], [true, false, false], 'where it was measured only');
    // The weights' check: every file's size and sha256 at the pinned revision.
    const sizes = Object.fromEntries(Object.entries(svgMod.FILES).map(([f, [b]]) => [f, b]));
    const sums = Object.fromEntries(Object.entries(svgMod.FILES).map(([f, [, h]]) => [f, h]));
    assert.equal(svgMod.checkFiles(sizes, sums), null);
    assert.match(svgMod.checkFiles({ ...sizes, 'config.json': 1 }, sums), /config\.json: 1 bytes/);
    assert.match(svgMod.checkFiles(sizes, { ...sums, 'tokenizer.json': '0'.repeat(64) }), /tokenizer\.json: its checksum/);
    assert.match(svgMod.checkFiles({ ...sizes, 'config.json': undefined }, sums), /config\.json: missing/);
    assert.deepEqual(svgMod.parseSums(`${'a'.repeat(64)}  config.json\n${'b'.repeat(64)} */x/tokenizer.json\nnoise`), { 'config.json': 'a'.repeat(64), 'tokenizer.json': 'b'.repeat(64) });
    // The gate's env: bound where the plugins bind, its key and ports, document reading's share kept free beside it.
    for (const [proxyHost, want] of [['127.0.0.1', '127.0.0.1'], ['0.0.0.0', '0.0.0.0']]) {
        c.proxy.host = proxyHost;
        let env = null;
        svgMod.spawnSvg(c, { key: 'kk' }, (file, args, opts) => { env = opts.env; assert.equal(file, require.resolve('../src/svg')); return { pid: null, on() {} }; });
        assert.deepEqual([env.LOL_SVG_HOST, env.LOL_SVG_KEY, env.LOL_SVG_PORT, env.LOL_SVG_VLLM_PORT, env.LOL_SVG_KEEP_GIB, env.LOL_SVG_MARGIN_PCT], [want, 'kk', '8895', '8101', '9', '8']);
    }
    // Its start check keeps the farm's safety margin too (owner, 2026-12-02). The PRO 6000: 97,887 MiB, so 8 % is 7.6 GiB.
    const T = 97887, freeMiB = (gib) => T - Math.round(gib * 1024);
    assert.equal(svgMod.noRoom(freeMiB(26.7), T, 9, 8), null, 'a farm sized with the tracer: its 10, reading\'s 9 and the margin are free');
    const live = svgMod.noRoom(freeMiB(20), T, 9, 8);
    assert.match(live, /20\.0 GB free; the SVG tracer needs about 10 GB, beside document reading's 9 GB and the farm's safety margin \(7\.6 GB\)\. Restart the farm/, 'a live switch beside an engine sized without it: refused, saying why (the old check let it take the margin)');
    assert.equal(svgMod.noRoom(freeMiB(20), T, 9, 0), null, 'margin 0 (a trial beside the farm, owner 14:54): reading\'s 9 GiB still kept');
    assert.match(svgMod.noRoom(freeMiB(8), T, 0, 0), /8\.0 GB free; the SVG tracer needs about 10 GB\. Restart/, 'its own share alone: said without the others');
    assert.match(svgMod.noRoom(NaN, T), /nvidia-smi did not answer/, 'a garbled reading refuses (NaN once slipped past `<`)');
    assert.match(svgMod.noRoom(0, 0), /nvidia-smi did not answer/);
    // Advertised only while up, with its key (or only a keyId with a farm password); never when off.
    const on = defaultConfig(); on.svg.enabled = true;
    assert.equal(buildSnapshot(on, { proxyUp: true, hostsUp: 1 }).svg, null, 'not until it is up');
    assert.deepEqual(buildSnapshot(on, { proxyUp: true, hostsUp: 1, svgUp: true, svgKey: 'kk' }).svg, { url: buildSnapshot(on, { proxyUp: true, hostsUp: 1, svgUp: true, svgKey: 'kk' }).svg.url, key: 'kk' });
    assert.match(buildSnapshot(on, { proxyUp: true, hostsUp: 1, svgUp: true, svgKey: 'kk' }).svg.url, /:8895$/);
    on.proxy.masterKey = 'pw';
    const keyed = buildSnapshot(on, { proxyUp: true, hostsUp: 1, svgUp: true, svgKey: 'kk' }).svg;
    assert.equal(keyed.key, null); assert.match(keyed.keyId, /^[0-9a-f]{8}$/);
    assert.equal(buildSnapshot(defaultConfig(), { proxyUp: true, hostsUp: 1, svgUp: true, svgKey: 'kk' }).svg, null, 'off in the config: never');
    // lol down stops its vLLM in WSL by its files, and the gate's own stop does too.
    const down = fs.readFileSync(path.join(__dirname, '..', 'src', 'commands', 'down.js'), 'utf8');
    assert.ok(down.includes("rt.svgPid, 'the SVG tracer'") && down.includes("require('../svg').stopInstance()"));
    const up = fs.readFileSync(path.join(__dirname, '..', 'src', 'commands', 'up.js'), 'utf8');
    assert.ok(up.includes('svgPid: svcById.svg.pid,') && up.includes('svg: liveHealth.svgKey || null'), 'its pid for lol down; its key on /lol/plugin-keys');
});

test('svg plugin: stopInstance runs stop.sh for the instance only, by its root; nothing without one', async () => {
    const svgMod = require('../src/svg');
    const calls = [];
    const vllm = {
        scriptCommand: (cfg, script, env, opts) => { calls.push({ script, env, distro: opts.distro }); return { cmd: 'x', args: [], env: {} }; },
        runCmd: async () => ({ code: 0 }),
    };
    await svgMod.stopInstance({ root: '/home/x/lol-vllm', distro: 'Ubuntu' }, { vllm });
    assert.deepEqual(calls, [{ script: 'stop.sh', env: { LOL_VLLM_ROOT: '/home/x/lol-vllm', LOL_VLLM_INSTANCE: 'svg' }, distro: 'Ubuntu' }]);
    calls.length = 0;
    assert.deepEqual(await svgMod.stopInstance({ root: '' }, { vllm }), { code: 0 }); assert.equal(calls.length, 0);
});

test('svg plugin (the owner\'s A36 run, 2026-12-03): too little room keeps the switch on for the restart that makes it; any other failure turns it off; the panel says why on both paths', async () => {
    const { startFailure, makeJobs, pluginToggle } = require('../src/commands/up');
    const quiet = { ok() {}, err() {}, step() {}, warn() {} };
    const room = 'The SVG tracer did not start: the GPU has 19.7 GB free; the SVG tracer needs about 10 GB, beside document reading\'s 9 GB and the farm\'s safety margin (7.6 GB). Restart the farm to make room (its chat memory is then sized with the tracer’s share), or close what else uses the GPU.';
    const kept = startFailure({ label: 'SVG tracer', lastStart: { ok: false, message: room, keepOn: true } });
    assert.deepEqual([kept.keep, kept.reason], [true, room]);
    assert.equal(kept.error, `${room} Its switch stays on for that restart.`);
    const other = startFailure({ label: 'Speech to text', lastStart: { ok: false, message: 'Speech to text did not become ready on port 8996 (see the [stt] log). Continuing without it.' } });
    assert.equal(other.keep, false, 'any other failure turns the switch off');
    assert.match(other.error, /^Speech to text did not become ready/, 'and says its own reason');
    assert.deepEqual(startFailure({ label: 'Classify (Laya)', lastStart: { ok: false, level: null, message: null } }),
        { keep: false, reason: null, error: 'Classify (Laya) did not come up — see the farm log.' }, 'an install that failed: its step is the job\'s to say (L9)');
    assert.equal(startFailure({ label: 'X' }).keep, false);
    // The job path (a first install) ends on the reason, not on the last step ("Starting SVG tracer").
    const jobs = makeJobs({ logger: quiet });
    pluginToggle(jobs, { id: 'svg', label: 'SVG tracer', pid: null, installed: () => false }, true, {}, async (on, progress) => {
        progress('Starting SVG tracer …', null);
        return { ok: false, error: kept.error, reason: kept.reason, kept: kept.keep };   // setPlugin's answer
    });
    await new Promise((res) => setTimeout(res, 10));
    assert.equal(jobs.jobView().error, kept.error, `the job ends on the tracer's own sentence: ${jobs.jobView().error}`);
    // The quick path (the weights on disk, the next Enable): setPlugin's answer reaches the panel as it is.
    const quick = await pluginToggle(makeJobs({ logger: quiet }), { id: 'svg', label: 'SVG tracer', pid: null, installed: () => true }, true, {},
        async () => ({ ok: false, error: kept.error, reason: kept.reason, kept: true }));
    assert.equal(quick.error, kept.error);
    // The gate's /health carries the code; waitForSvg and the descriptor's waitReady pass it on as keepOn.
    const svgMod = require('../src/svg');
    const desc = require('../src/plugins/registry').DESCRIPTORS.find((d) => d.id === 'svg');
    for (const [code, keepOn] of [['room', true], [null, false]]) {
        const state = { up: false, error: 'the GPU has 8.0 GB free; the SVG tracer needs about 10 GB.', code };
        const gate = svgMod.createGate({ key: 'k', vllmUrl: 'http://127.0.0.1:9', state, log: () => {} });
        await new Promise((r) => gate.listen(0, '127.0.0.1', r));
        const port = gate.address().port;
        try {
            assert.deepEqual(await svgMod.waitForSvg(port, 3000), { up: false, error: state.error, code });
            const r = await desc.waitReady({ svg: { port }, proxy: { host: '127.0.0.1' } }, {}, () => false);
            assert.deepEqual([r.ok, r.keepOn], [false, keepOn], `code ${code}`);
        } finally { gate.close(); }
    }
});

test('svg plugin (A36): a download whose bytes stand still says it is still receiving, not a bare 0%', async () => {
    const svgMod = require('../src/svg');
    if (!svgMod.supported()) { console.log('     (the tracer installs on Windows x64 only: skipped here)'); return; }
    const seen = [];
    let looks = 0;
    const vllm = {
        probe: async () => ({ st: { installs: [{ root: '/fake/root' }] } }),
        targetOf: () => ({ root: '/fake/root' }),
        linuxCmd: async (t, argv) => {
            if (argv[0] === 'du') { looks++; return { code: 0, out: `${looks < 3 ? 0 : 1000}\t/fake` }; }   // 0, then 0 again, then moving
            if (/\/hf$/.test(argv[0])) { await new Promise((r) => setTimeout(r, 150)); return { code: 1, err: 'stopped by the test' }; }
            return { code: 0, out: '' };   // stat: no file yet
        },
    };
    const ok = await svgMod.ensureSvg({}, (m) => seen.push(m), { vllm, log: { step() {}, warn() {} }, meterMs: 10 });
    assert.equal(ok, false, 'the test stops the download: no marker written');
    const looked = seen.filter((m) => /^Downloading Unlimited-SVG/.test(m));
    assert.equal(looked[0], 'Downloading Unlimited-SVG', 'the first look: no earlier one to compare');
    assert.match(looked[1], /^Downloading Unlimited-SVG: still receiving\. Hugging Face writes the file in bursts/, `bytes that stood still say so: ${looked[1]}`);
    assert.ok(looked.slice(2).includes('Downloading Unlimited-SVG'), 'and bytes that move again drop the note');
});

test('registry: a start that fails cleans up as a stop does (afterStop: the SVG tracer\'s vLLM outlives its gate)', async () => {
    const { EventEmitter } = require('events');
    let cleaned = 0;
    const desc = {
        id: 'fake', label: 'Fake', logPrefix: 'fake', configKey: 'fake', healthKey: 'fakeUp', runsOn: 'farm',
        enabled: () => true, port: () => 1, ensure: async () => true,
        spawn: () => Object.assign(new EventEmitter(), { pid: null }),
        waitReady: async () => ({ ok: false, level: 'warn', message: 'no' }),
        alive: async () => false, afterStop: async () => { cleaned++; },
    };
    const svc = new FarmService(desc);
    const log = { step() {}, warn() {}, childPrefix: () => () => {} };
    const r = await svc.start({}, { log });
    assert.equal(r.ok, false); assert.equal(cleaned, 1, 'a failed start');
    await svc.stop(); assert.equal(cleaned, 2, 'a stop');
});

test('svg gate: the key, a picture\'s type and size, the kind picks the sampling, NDJSON to the SVG; a loop or a cut reply said; busy past 2 + 8; a client gone cancels upstream; no picture or SVG in its log', async () => {
    const svgMod = require('../src/svg');
    const http = require('http');
    const seen = []; let closedEarly = 0; let mode = 'ok';
    const fake = http.createServer(async (req, res) => {
        let b = ''; for await (const ch of req) b += ch;
        seen.push(JSON.parse(b));
        res.writeHead(200, { 'content-type': 'text/event-stream' });
        res.on('close', () => { if (!res.writableFinished) closedEarly++; });
        const send = (o) => res.write(`data: ${JSON.stringify(o)}\n\n`);
        const m = mode;
        if (m === 'ok' || m === 'cut') {
            for (const piece of ['Here: <svg xmlns="http://www.w3.org/2000/svg">', '<rect width="1"/>', m === 'ok' ? '</svg>' : '<g>']) send({ choices: [{ delta: { content: piece } }] });
            send({ choices: [{ delta: {}, finish_reason: m === 'ok' ? 'stop' : 'length' }] });
            send({ choices: [], usage: { completion_tokens: 3 } });
            res.end('data: [DONE]\n\n');
        } else if (m === 'loop') {
            send({ choices: [{ delta: { content: '<svg><path d="' } }] });
            const t = setInterval(() => send({ choices: [{ delta: { content: '433 433 433 433 433 ' } }] }), 1);
            res.on('close', () => clearInterval(t));
        }   // 'slow': nothing until the gate lets go
    });
    await new Promise((r) => fake.listen(0, '127.0.0.1', r));
    const state = { up: true, error: null };
    const lines = [];
    const gate = svgMod.createGate({ key: 'k', vllmUrl: `http://127.0.0.1:${fake.address().port}`, state, log: (l) => lines.push(l), tickMs: 20 });
    await new Promise((r) => gate.listen(0, '127.0.0.1', r));
    const base = `http://127.0.0.1:${gate.address().port}`;
    const post = (q = '', { key = 'k', type = 'image/png', body = Buffer.from('png!'), signal } = {}) =>
        fetch(`${base}/trace${q}`, { method: 'POST', headers: { ...(key ? { authorization: `Bearer ${key}` } : {}), 'content-type': type }, body, signal });
    const ndjson = async (r) => (await r.text()).trim().split('\n').map((l) => JSON.parse(l));
    const settle = () => new Promise((r) => setTimeout(r, 150));
    try {
        assert.equal((await fetch(`${base}/health`)).status, 200);
        state.up = false;
        assert.deepEqual(await (await fetch(`${base}/health`)).json(), { loading: true });
        assert.equal((await post()).status, 503, 'not ready: 503');
        state.error = 'the GPU has 2 GB free';
        assert.deepEqual(await (await fetch(`${base}/health`)).json(), { error: 'the GPU has 2 GB free' });
        state.up = true; state.error = null;
        assert.equal((await post('', { key: 'nope' })).status, 401);
        assert.equal((await post('', { key: null })).status, 401);
        assert.equal((await post('', { type: 'text/plain' })).status, 415);
        assert.equal((await post('', { body: Buffer.alloc(0) })).status, 415, 'no picture');
        assert.equal((await post('', { body: Buffer.alloc(svgMod.MAX_BYTES + 1) })).status, 413);
        assert.equal(seen.length, 0, 'none of these reached vLLM');
        // A drawing: temperature 0, the fixed prompt, the picture as a data URL; the SVG out of the reply.
        let out = await ndjson(await post());
        const last = out[out.length - 1];
        assert.deepEqual([last.svg, last.tokens, last.kind], ['<svg xmlns="http://www.w3.org/2000/svg"><rect width="1"/></svg>', 3, 'drawing']);
        const sent = seen[0];
        assert.deepEqual([sent.temperature, sent.max_tokens, sent.messages[0].content[1].text], [0, 30000, '<image> SVG:']);
        assert.equal(sent.messages[0].content[0].image_url.url, `data:image/png;base64,${Buffer.from('png!').toString('base64')}`);
        out = await ndjson(await post('?kind=photo', { type: 'image/jpeg' }));
        assert.equal(seen[1].temperature, 0.5, 'a photo: 0.5 (at 0, photos looped)');
        assert.equal(out[out.length - 1].kind, 'photo');
        mode = 'cut';
        out = await ndjson(await post());
        assert.equal(out[out.length - 1].code, 'long', 'cut at the cap: said, no broken SVG');
        mode = 'loop';
        out = await ndjson(await post());
        assert.equal(out[out.length - 1].code, 'loop', 'a reply repeating itself is stopped');
        await settle();
        assert.ok(closedEarly >= 1, 'and vLLM is let go');
        // Busy: 2 at once and 8 waiting, the 11th refused; everyone gone, the slots come back.
        mode = 'slow';
        const acs = []; const held = [];
        for (let i = 0; i < 10; i++) { const ac = new AbortController(); acs.push(ac); held.push(await post('', { signal: ac.signal })); }
        assert.equal((await post()).status, 429, 'past 2 + 8: busy');
        const firstWaiting = await held[2].body.getReader().read();
        assert.match(Buffer.from(firstWaiting.value).toString(), /"waiting":1/);
        // The queue moves (one running gives up): the second waiting hears it is first now (review 2026-12-03).
        const r3 = held[3].body.getReader();
        let heard = Buffer.from((await r3.read()).value).toString();
        assert.match(heard, /"waiting":2/);
        acs[0].abort();
        for (const until = Date.now() + 2000; !/"waiting":1/.test(heard) && Date.now() < until;) {
            // Raced with a timer: on a gate that never tells, a bare read waits for the server's own timeout (5 min).
            const { value, done } = await Promise.race([r3.read(), new Promise((r) => setTimeout(() => r({ done: true }), Math.max(1, until - Date.now())))]);
            if (done) break;
            heard += Buffer.from(value).toString();
        }
        assert.match(heard, /"waiting":1/, 'a waiting picture hears its new place');
        const before = closedEarly;
        for (const ac of acs) ac.abort();
        await settle();
        assert.ok(closedEarly - before >= 2, 'the two running were cancelled at vLLM');
        mode = 'ok';
        out = await ndjson(await post());
        assert.ok(out[out.length - 1].svg, 'the slots are free again');
        assert.ok(lines.length > 0 && lines.every((l) => !/png!|cG5nIQ|<svg|<rect/.test(l)), 'its log: counts and seconds only');
        // A bad request line (no key needed) and a client hanging up mid-upload: answered or closed, never the gate's
        // end (review 2026-12-03 H1: each one ended the process, so its vLLM restarted for everyone).
        const raw = (text, then = () => {}) => new Promise((resolve) => {
            const s = require('net').connect(gate.address().port, '127.0.0.1', () => { s.write(text); then(s); });
            let got = ''; s.on('data', (d) => { got += d; }); s.on('close', () => resolve(got)); s.on('error', () => resolve(got));
        });
        assert.match(await raw('GET //[ HTTP/1.1\r\nHost: x\r\nConnection: close\r\n\r\n'), /^HTTP\/1\.1 400/, 'a bad URL: 400');
        await raw('POST /trace HTTP/1.1\r\nHost: x\r\nAuthorization: Bearer k\r\nContent-Type: image/png\r\nContent-Length: 100000\r\n\r\n' + 'x'.repeat(500), (s) => setTimeout(() => s.destroy(), 50));
        await settle();
        assert.equal((await fetch(`${base}/health`)).status, 200, 'the gate is still there');
        out = await ndjson(await post());
        assert.ok(out[out.length - 1].svg, 'and still traces');
        // The pieces.
        assert.equal(svgMod.looping('ab'.repeat(600)), true);
        assert.equal(svgMod.looping(Array.from({ length: 300 }, (_, i) => `<rect x="${i}"/>`).join('')), false);
        assert.equal(svgMod.svgOf('x<svg a="1">y</svg>z'), '<svg a="1">y</svg>');
        assert.equal(svgMod.svgOf('<svg>cut'), null);
    } finally { gate.close(); fake.close(); gate.closeAllConnections && gate.closeAllConnections(); fake.closeAllConnections && fake.closeAllConnections(); }
});

test('every `ollama serve` the farm starts has Ollama\'s cloud off (privacy.md: OLLAMA_NO_CLOUD; review 2026-12-03: lol install\'s did not)', () => {
    const files = [];
    const walk = (d) => { for (const e of fs.readdirSync(d, { withFileTypes: true })) { const p = path.join(d, e.name); if (e.isDirectory()) walk(p); else if (p.endsWith('.js')) files.push(p); } };
    walk(path.join(__dirname, '..', 'src'));
    const starters = files.filter((f) => /spawn\(\s*'ollama'\s*,\s*\['serve'\]/.test(fs.readFileSync(f, 'utf8')));
    assert.ok(starters.length >= 2, `up.js and install.js start one: ${starters.map((f) => path.basename(f))}`);
    for (const f of starters) assert.ok(fs.readFileSync(f, 'utf8').includes("OLLAMA_NO_CLOUD: '1'"), `${path.relative(path.join(__dirname, '..'), f)} starts ollama serve without OLLAMA_NO_CLOUD`);
});

test('the client\'s FARM_PORTS (shell io.ts: a Fetch or Send box never aims at the farm) names every port the farm listens on', () => {
    const file = path.join(__dirname, '..', '..', 'shell', 'src', 'main', 'io.ts');
    if (!fs.existsSync(file)) return 'skip';   // a farm-only copy (the Farm app ships farm/ alone)
    const src = fs.readFileSync(file, 'utf8');
    const listed = new Set(/FARM_PORTS[^=]*=\s*new Set\(\[([\d,\s]+)\]\)/.exec(src)[1].split(',').map((x) => Number(x.trim())));
    // Left out on purpose (io.ts says why): the bus's MQTT and OSC (standard ports a person's own devices use) and its
    // WebSocket (the Computer's own door to it), the beacon's UDP (on the laptops), the tracer's vLLM (loopback only).
    const by = { 'bus.mqttPort': 1, 'bus.oscPort': 1, 'bus.wsPort': 1, 'beacon.port': 1, 'svg.vllmPort': 1 };
    const c = defaultConfig(); const missing = [];
    const walk = (o, p) => { for (const [k, v] of Object.entries(o || {})) { if (v && typeof v === 'object' && !Array.isArray(v)) walk(v, `${p}${k}.`); else if (/port/i.test(k) && Number.isInteger(v) && !by[p + k] && !listed.has(v)) missing.push(`${p}${k} ${v}`); } };
    walk(c, '');
    assert.deepEqual(missing, [], 'a new plugin\'s port goes into FARM_PORTS (review 2026-12-03: the SVG tracer\'s 8895 was not)');
});

test('svg hook (farm/vllm/svg_hook): vLLM\'s three size constants rewritten in memory, each found once or the start fails', () => {
    const { spawnSync } = require('child_process');
    const hook = path.join(__dirname, '..', 'vllm', 'svg_hook', 'sitecustomize.py');
    const py = ['python3', 'python', 'py'].find((p) => spawnSync(p, ['-c', 'import sys; assert sys.version_info >= (3, 8)']).status === 0);
    if (!py) { console.log('       (skipped: no Python 3)'); return 'skip'; }
    const run = (src) => spawnSync(py, ['-I', '-c', `import importlib.util, sys
spec = importlib.util.spec_from_file_location('svg_hook', sys.argv[1]); m = importlib.util.module_from_spec(spec); spec.loader.exec_module(m)
print(m.rewrite(sys.argv[2]), end='')`, hook, src], { encoding: 'utf8' });
    // vLLM 0.33's lines (transformers_utils/processors/deepseek_ocr.py:21-23).
    const ok = run('x = 1\nBASE_SIZE = 1024\nIMAGE_SIZE = 640\nCROP_MODE = True\nMIN_CROPS = 2\n');
    assert.equal(ok.status, 0, ok.stderr);
    assert.equal(ok.stdout.replace(/\r\n/g, '\n'), 'x = 1\nBASE_SIZE = 2048\nIMAGE_SIZE = 2048\nCROP_MODE = False\nMIN_CROPS = 2\n');
    const gone = run('BASE_SIZE = 1024\nIMAGE_SIZE = 640\n');
    assert.notEqual(gone.status, 0); assert.match(gone.stderr, /CROP_MODE found 0 times/);
    assert.match(fs.readFileSync(hook, 'utf8'), /_TARGET = "vllm\.transformers_utils\.processors\.deepseek_ocr"/);
});

test('classify + stt services: refusals and bookkeeping; OCR vision calls take turns (plan 0.4) — stub models (farm/src/pysvc/check_services.py)', () => {
    // Needs a Python with fastapi + httpx + python-multipart: LOL_PYSVC_PYTHON, or a farm venv that has them. Skips otherwise.
    const { spawnSync } = require('child_process');
    const bin = process.platform === 'win32' ? ['Scripts', 'python.exe'] : ['bin', 'python'];
    const candidates = [process.env.LOL_PYSVC_PYTHON, ...['.classify', '.stt'].map((d) => path.join(__dirname, '..', d, 'venv', ...bin))].filter(Boolean);
    const py = candidates.find((p) => fs.existsSync(p) && spawnSync(p, ['-c', 'import fastapi, httpx, multipart']).status === 0);
    if (!py) { console.log('       (skipped: no Python with fastapi + httpx; set LOL_PYSVC_PYTHON)'); return 'skip'; }
    const r = spawnSync(py, ['-W', 'ignore', path.join(__dirname, '..', 'src', 'pysvc', 'check_services.py')], { encoding: 'utf8', env: { ...process.env, PYTHONDONTWRITEBYTECODE: '1' }, timeout: 120000 });
    assert.equal(r.status, 0, r.stdout + r.stderr);
});

test('the document reader: Word, PowerPoint, Excel and HTML files made by the check come out whole and in order (farm/src/pysvc/check_extract.py)', () => {
    // Needs the OCR service's own packages (src/extract.js BASE_DEPS): LOL_PYSVC_PYTHON, or this farm's .extract venv. Skips otherwise.
    const { spawnSync } = require('child_process');
    const venv = path.join(__dirname, '..', '.extract', 'venv', ...(process.platform === 'win32' ? ['Scripts', 'python.exe'] : ['bin', 'python']));
    const py = [process.env.LOL_PYSVC_PYTHON, venv].filter(Boolean).find((p) => fs.existsSync(p) && spawnSync(p, ['-c', 'import docx, pptx, openpyxl, pymupdf, cv2, fastapi, requests']).status === 0);
    if (!py) { console.log('       (skipped: no Python with the document reader\'s packages; set LOL_PYSVC_PYTHON)'); return 'skip'; }
    const r = spawnSync(py, ['-X', 'utf8', path.join(__dirname, '..', 'src', 'pysvc', 'check_extract.py')], { encoding: 'utf8', env: { ...process.env, PYTHONDONTWRITEBYTECODE: '1' }, timeout: 120000 });
    assert.equal(r.status, 0, r.stdout + r.stderr);
});

// ---- ComfyQ's machines on the network (src/comfyq.js, COMFYQ_PLAN step 1) ----------------------------
const comfyqM = require('../src/comfyq');
// A status as ComfyQ sends it (its statusSnapshot.js buildSnapshot). Made up: no machine's, no person's.
const comfyqStatus = (over = {}) => ({
    v: 1, id: '6f1c0f0e-1111-4222-8333-444455556666', name: 'AN-TEST', hostname: 'an-test', ips: ['192.0.2.7'], apiPort: 3000, uiPort: 5173,
    mode: 'student', gpu: 'A GPU', vramGb: 24, accessLocked: false,
    servedWorkflows: [
        { id: 'image_flux3_klein_t2i', name: 'flux3', title: 'Make a picture, slower but finer', summary: 'Write a detailed description.', category: 't2i', estimatedDurationSec: 39, primary: true, busy: false, port: 8188 },
        { id: 'audio_stable_audio_3_medium', title: 'Make a sound', summary: '', category: 'audio', estimatedDurationSec: 20.4, busy: true },
    ],
    jobs: { running: null, runningAll: [{ id: 'j1', user: 'someone', prompt: 'a prompt that is not ours to keep' }], scheduled: [] },
    ...over,
});

test('comfyq: a status is read strictly: its own shape, the sender\'s address, nothing of a job or a person; anything else is dropped, never thrown', () => {
    const m = comfyqM.readStatus(Buffer.from(JSON.stringify(comfyqStatus())), '192.0.2.50');
    assert.deepEqual(m, {
        id: '6f1c0f0e-1111-4222-8333-444455556666', name: 'AN-TEST', address: '192.0.2.50', port: 3000, mode: 'student', locked: false,
        models: [
            { id: 'image_flux3_klein_t2i', title: 'Make a picture, slower but finer', summary: 'Write a detailed description.', kind: 't2i', busy: false, seconds: 39 },
            { id: 'audio_stable_audio_3_medium', title: 'Make a sound', summary: '', kind: 'audio', busy: true, seconds: 20 },
        ],
    });
    const kept = JSON.stringify(m);
    assert.ok(!kept.includes('someone') && !kept.includes('not ours'), 'a job\'s name and prompt are not kept');
    assert.ok(!kept.includes('192.0.2.7'), 'the address it claims is not used: the one it came from is');
    assert.deepEqual(comfyqM.readStatus(JSON.stringify(comfyqStatus()), '192.0.2.50'), m, 'a text as a datagram\'s bytes');
    const bad = [
        'not json', '[]', 'null', '{}', '5', JSON.stringify({ v: '1', id: 'a', mode: 'student' }),
        JSON.stringify(comfyqStatus({ id: { toString: 1 } })), JSON.stringify(comfyqStatus({ id: 'a b' })), JSON.stringify(comfyqStatus({ id: '' })),
        JSON.stringify(comfyqStatus({ mode: 'other' })), JSON.stringify(comfyqStatus({ mode: ['student'] })),
        'x'.repeat(comfyqM.MAX_BYTES + 1), Buffer.alloc(comfyqM.MAX_BYTES + 1, 0x20),
    ];
    for (const b of bad) assert.equal(comfyqM.readStatus(b, '192.0.2.50'), null, String(b).slice(0, 40));
    assert.equal(comfyqM.readStatus(JSON.stringify(comfyqStatus()), undefined), null, 'no sender, no machine');
    assert.equal(comfyqM.readStatus({ v: 1 }, '192.0.2.50'), null, 'neither a text nor bytes');
    // Wrong types inside are left out or take the default: nothing is converted (review 2026-12-21's first finding).
    const odd = comfyqM.readStatus(JSON.stringify(comfyqStatus({
        name: { toString: 1 }, hostname: 7, apiPort: '3000', accessLocked: 'yes',
        servedWorkflows: [null, 5, { id: { a: 1 } }, { id: '../etc' }, { id: 'ok_1', title: 9, category: {}, busy: 'true', estimatedDurationSec: '3' },
            { id: 'long', title: 't'.repeat(500), summary: 's'.repeat(5000) }, ...Array.from({ length: 50 }, (_, i) => ({ id: `w${i}` }))],
    })), '192.0.2.50');
    assert.equal(odd.name, '192.0.2.50', 'no name that is a text: the address');
    assert.deepEqual([odd.port, odd.locked], [3000, false]);
    assert.deepEqual(odd.models[0], { id: 'ok_1', title: 'ok_1', summary: '', kind: '', busy: false, seconds: null });
    assert.deepEqual([odd.models[1].title.length, odd.models[1].summary.length], [200, 600], 'texts are cut');
    assert.equal(odd.models.length, comfyqM.MAX_MODELS - 4, 'the first 32 entries are read, the four bad ones left out');
});

test('comfyq: the table keeps one entry for an address, marks it stale after 30 s, drops it after 120 s, and never grows past its cap', () => {
    const m = comfyqM.readStatus(JSON.stringify(comfyqStatus()), '192.0.2.50');
    const t = comfyqM.makeTable();
    assert.equal(t.heard(m, 1000), true);
    assert.equal(t.heard({ ...m, id: 'another-id' }, 2000), true, 'the same address again, whatever id it claims');
    assert.equal(t.list(2000).length, 1);
    assert.deepEqual([t.list(2000)[0].open, t.list(2000)[0].stale], [true, false]);
    assert.equal(t.list(2000 + comfyqM.STALE_MS + 1)[0].stale, true);
    assert.equal(t.list(2000 + comfyqM.DROP_MS + 1).length, 0);
    for (let i = 0; i < comfyqM.MAX_MACHINES + 10; i++) t.heard({ ...m, address: `198.51.100.${i}` }, 500000);
    assert.equal(t.list(500000).length, comfyqM.MAX_MACHINES, 'a flood of senders cannot grow it');
    // Open for bookings: ComfyQ's student mode and no password. The farm's status counts those, and not a stale one.
    const t2 = comfyqM.makeTable();
    t2.heard({ ...m, address: 'a', name: 'B-setup', mode: 'admin' }, 0);
    t2.heard({ ...m, address: 'b', name: 'A-locked', locked: true }, 0);
    t2.heard({ ...m, address: 'c', name: 'C-open' }, 0);
    assert.deepEqual(t2.list(0).map((x) => [x.name, x.open]), [['A-locked', false], ['B-setup', false], ['C-open', true]]);
    assert.deepEqual(comfyqM.summaryOf(t2.list(0)), { machines: 1, models: 2 });
    assert.deepEqual(comfyqM.summaryOf(t2.list(comfyqM.STALE_MS + 1)), { machines: 0, models: 0 });
});

test('comfyq: an added address is a host or host:port and nothing else, in the file as when it is asked', () => {
    assert.deepEqual(comfyqM.hostOf('10.10.16.58'), { host: '10.10.16.58', port: 3000 });
    assert.deepEqual(comfyqM.hostOf(' an-a6000:3001 '), { host: 'an-a6000', port: 3001 });
    for (const bad of ['', 'http://x', 'x/y', 'x:0', 'x:70000', 'x:', '-x', 'a b', null, 5, {}]) assert.equal(comfyqM.hostOf(bad), null, String(bad));
    assert.equal(ConfigSchema.safeParse({ comfyq: { enabled: true, hosts: ['10.10.16.58', 'an-a6000:3001'] } }).success, true);
    assert.equal(ConfigSchema.safeParse({ comfyq: { hosts: ['http://10.10.16.58:3000'] } }).success, false, 'a URL is said, not kept');
    assert.equal(ConfigSchema.safeParse({ comfyq: { host: 'x' } }).success, false, 'strict, as every section');
    assert.deepEqual(defaultConfig().comfyq, { enabled: false, hosts: [] }, 'off by default');
});

test('comfyq: the panel\'s added addresses are kept as the config reads them: trimmed, the port only when not 3000, once each, at most 32, a bad one named; the next start parses the file', () => {
    assert.deepEqual(comfyqM.hostsFrom([' an-a6000:3001 ', '10.10.16.58:3000', '10.10.16.58', 'AN-A6000:3001', 'x.lan']), { hosts: ['an-a6000:3001', '10.10.16.58', 'x.lan'] });
    assert.deepEqual(comfyqM.hostsFrom([]), { hosts: [] }, 'the last one removed');
    const many = Array.from({ length: comfyqM.MAX_HOSTS + 1 }, (_, i) => `h${i}`);
    for (const bad of [['x:0'], ['x:99999'], ['http://10.10.16.58'], ['a b'], [''], ['  '], [{ toString: 1 }], [null], [5], 'x', null, many]) {
        const r = comfyqM.hostsFrom(bad);
        assert.ok(r.error && !r.hosts, `refused: ${String(JSON.stringify(bad)).slice(0, 40)}`);
    }
    assert.match(comfyqM.hostsFrom(['ok', 'http://x']).error, /^"http:\/\/x" is not an address: give the machine's IP address or name, with :port when its port is not 3000/);
    assert.match(comfyqM.hostsFrom([{ toString: 1 }]).error, /^That is not an address/, 'another value is never turned into text');
    assert.deepEqual(comfyqM.hostsFrom(many.slice(0, 32).concat(['H0'])).hosts.length, 32, 'a repeat does not count');
    // What the panel saves, the next `lol up` reads, the switch kept (an address the schema refused would stop the farm).
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'lol-cq-'));
    try {
        const file = path.join(dir, 'lol.config.json');
        fs.writeFileSync(file, JSON.stringify({ comfyq: { enabled: true } }));
        const { hosts } = comfyqM.hostsFrom([' an-a6000:3001 ', '10.10.16.58:3000', 'h:65535', 'h:1']);
        assert.equal(patchSection(file, 'comfyq', { hosts }).ok, true);
        assert.deepEqual(ConfigSchema.parse(JSON.parse(fs.readFileSync(file, 'utf8'))).comfyq, { enabled: true, hosts: ['an-a6000:3001', '10.10.16.58', 'h:65535', 'h:1'] });
    } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});

test('comfyq: an address added while it listens is asked at once (no restart, the list kept); one removed is asked no more', async () => {
    const http = require('http');
    const dgram = require('dgram');
    let asked = 0;
    const srv = http.createServer((req, res) => {
        asked++;
        res.writeHead(200, { 'content-type': 'application/json' }); res.end(JSON.stringify(comfyqStatus({ name: 'AN-LATE' })));
    });
    await new Promise((r) => srv.listen(0, '127.0.0.1', r));
    const key = `127.0.0.1:${srv.address().port}`;
    const probe = dgram.createSocket('udp4');
    await new Promise((r) => probe.bind(0, '127.0.0.1', r));
    const udpPort = probe.address().port;
    await new Promise((r) => probe.close(r));
    const q = comfyqM.start({ hosts: [], port: udpPort, probeMs: 600000 });
    try {
        assert.deepEqual(q.list(), []);
        await q.setHosts([key]);
        assert.deepEqual(q.list().map((m) => m.name), ['AN-LATE'], 'listed as soon as it answered');
        assert.equal(asked, 1);
        await q.setHosts([]);
        assert.equal(asked, 1, 'removed: not asked');
        assert.deepEqual(q.list().map((m) => m.name), ['AN-LATE'], 'what was heard stays until it goes stale, as a machine that stops announcing');
    } finally { q.stop(); await new Promise((r) => srv.close(r)); }
});

test('comfyq: a datagram lists the machine at the address it came from; a bad one changes nothing; an added address is asked', async () => {
    const http = require('http');
    const dgram = require('dgram');
    let body = JSON.stringify(comfyqStatus({ name: 'AN-ASKED', apiPort: 9 }));
    const srv = http.createServer((req, res) => {
        if (req.url !== '/federation/self') { res.writeHead(404); return res.end(); }
        res.writeHead(200, { 'content-type': 'application/json' }); res.end(body);
    });
    await new Promise((r) => srv.listen(0, '127.0.0.1', r));
    const apiPort = srv.address().port;
    const probe = dgram.createSocket('udp4');
    await new Promise((r) => probe.bind(0, '127.0.0.1', r));
    const udpPort = probe.address().port;
    await new Promise((r) => probe.close(r));
    const said = [];
    const q = comfyqM.start({ hosts: [`127.0.0.1:${apiPort}`, 'not a host'], port: udpPort, probeMs: 600000, log: (l) => said.push(l) });
    const send = (buf) => new Promise((res, rej) => { const s = dgram.createSocket('udp4'); s.send(buf, udpPort, '127.0.0.1', (e) => { s.close(); if (e) rej(e); else res(); }); });
    try {
        await waitFor(() => q.list().length === 1, 3000, 'the added address to answer');
        assert.deepEqual(q.list().map((m) => [m.name, m.address, m.port]), [['AN-ASKED', '127.0.0.1', apiPort]], 'listed at the port that answered, not the one it claims');
        for (const junk of ['{"v":1,"id":{"toString":1},"mode":"student"}', 'garbage', '', '[1,2,3]']) await send(Buffer.from(junk));
        await send(Buffer.alloc(60000, 0x41));
        await send(Buffer.from(JSON.stringify(comfyqStatus({ name: 'AN-HEARD' }))));
        await waitFor(() => q.list().length === 2, 3000, 'the datagram to be heard');
        assert.deepEqual(q.list().map((m) => [m.name, m.address, m.port, m.open]), [['AN-ASKED', '127.0.0.1', apiPort, true], ['AN-HEARD', '127.0.0.1', 3000, true]]);
        assert.deepEqual(said, [], 'nothing to say');
        // What an asked address may answer: a status under the cap, or nothing.
        body = 'x'.repeat(comfyqM.MAX_BYTES + 10);
        assert.equal(await comfyqM.ask(`127.0.0.1:${apiPort}`), null, 'a body past the cap');
        body = '{"v":1}';
        assert.equal(await comfyqM.ask(`127.0.0.1:${apiPort}`), null, 'not a status');
        assert.equal(await comfyqM.ask('http://127.0.0.1/'), null, 'not an address');
    } finally {
        q.stop();
        await new Promise((r) => srv.close(r));
    }
    assert.equal(await comfyqM.ask(`127.0.0.1:${apiPort}`), null, 'nothing listening there any more');
});

test('comfyq: the registry runs it as its own process, off by default; the farm\'s status counts its open machines only while it is up', async () => {
    const c = defaultConfig();
    const svc = makeServices().find((s) => s.id === 'comfyq');
    assert.equal(svc.enabled(c), false, 'off by default (one more port listened on)');
    assert.equal(svc.isLate(c), true, 'started once the farm is public');
    // The farm's side of its channel: a list, capped; anything else changes nothing.
    assert.equal(comfyqM.listFrom(null), null);
    assert.equal(comfyqM.listFrom({ machines: 'x' }), null);
    assert.deepEqual(comfyqM.listFrom({ machines: [null, { name: 1 }, { name: 'A', address: 'a', models: [] }] }), [{ name: 'A', address: 'a', models: [] }]);
    assert.equal(comfyqM.listFrom({ machines: Array.from({ length: 500 }, () => ({ name: 'A', address: 'a', models: [] })) }).length, comfyqM.MAX_MACHINES);
    const on = { ...c, comfyq: { enabled: true, hosts: [] } };
    assert.equal(buildSnapshot(on, { proxyUp: true, hostsUp: 1, comfyqUp: false, comfyq: { machines: 2, models: 5 } }).comfyq, null, 'down → not advertised');
    assert.equal(buildSnapshot(c, { proxyUp: true, hostsUp: 1, comfyqUp: true, comfyq: { machines: 2, models: 5 } }).comfyq, null, 'off → not advertised');
    assert.deepEqual(buildSnapshot(on, { proxyUp: true, hostsUp: 1, comfyqUp: true, comfyq: { machines: 2, models: 5 } }).comfyq, { machines: 2, models: 5 });
    assert.deepEqual(buildSnapshot(on, { proxyUp: true, hostsUp: 1, comfyqUp: true }).comfyq, { machines: 0, models: 0 }, 'up, none heard yet');
    // Its real process: it speaks to the farm at once, its log reaches the farm's, and a stop ends it.
    const out = [];
    const log = { step() {}, ok() {}, warn() {}, err() {}, childPrefix: () => (d) => out.push(String(d)) };
    const res = await svc.start(on, { log });
    try {
        assert.equal(res.ok, true, res.message);
        assert.ok(svc.pid && svc.pid !== process.pid, 'its own process');
        assert.ok(Array.isArray(svc.ctx.machines), 'its list reached the farm');
        await waitFor(() => out.join('').includes('listening for ComfyQ\'s announcements on udp 41999'), 3000, 'its first log line');
    } finally { await svc.stop(); }
    assert.equal(svc.pid, null);
    assert.equal(svc.up, false);
});

test('comfyq: LOL Vibe\'s list and a model\'s guide through the farm (COMFYQ_PLAN step 2): only open machines, only the farm\'s own list asked, the guide read strictly, every failure answered', async () => {
    const http = require('http');
    const { startSelfServer } = require('../src/selfServer');
    // A stand-in ComfyQ: its /workflows/<id> and /parameters as ComfyQ shapes them (made up), and a hostile model.
    const asked = [];
    const wf = { id: 'image_flux3_klein_t2i', summary: { title: 'Make a picture, slower but finer', summary: 'Write a detailed description.', description: 'd'.repeat(3000),
        category: 't2i', estimatedDurationSec: 39.4, promptGuides: [{ label: 'Prompting basics', url: 'https://docs.example/prompting', tip: 'Medium first, then the scene.' },
            { label: 'Bad link', url: 'javascript:alert(1)', tip: 't' }, { label: 'Spaces', url: 'https://x y', tip: '' }, null, 5] } };
    const params = { parameters: [
        { key: 'seed', type: 'number', label: 'Seed', order: 7, default: 42 },
        { key: 'image', type: 'image', label: 'Picture to edit', order: 0, required: true },
        { key: 'prompt', type: 'textarea', label: 'Prompt', order: 1, required: true, default: 'a cat' },
        { key: 'off', type: 'text', label: 'Off', order: 2, enabled: false },
        { key: '../x', type: 'text', order: 3 }, { key: 'weird', type: 'script', order: 4 }, { key: 'size', type: 'select', label: 'Size', order: 5, options: ['1:1', { a: 1 }, 2] },
        { key: 'objdef', type: 'text', label: 'Obj', order: 6, default: { toString: 1 } },
    ] };
    const srv = http.createServer((req, res) => {
        asked.push(req.url);
        if (req.url === '/workflows/image_flux3_klein_t2i') { res.writeHead(200, { 'content-type': 'application/json' }); return res.end(JSON.stringify(wf)); }
        if (req.url === '/workflows/image_flux3_klein_t2i/parameters') { res.writeHead(200, { 'content-type': 'application/json' }); return res.end(JSON.stringify(params)); }
        // Valid JSON past 256 KiB, so only the cap refuses it (night n° 49: a body that was not JSON failed with the cap removed).
        if (req.url.startsWith('/workflows/huge')) { res.writeHead(200); return res.end(JSON.stringify({ summary: { title: 'x'.repeat(300000) }, parameters: [] })); }
        res.writeHead(404); res.end();
    });
    await new Promise((r) => srv.listen(0, '127.0.0.1', r));
    const port = srv.address().port;
    const machine = (over) => ({ id: 'i', name: 'AN-TEST', address: '127.0.0.1', port, mode: 'student', locked: false, open: true, stale: false,
        models: [{ id: 'image_flux3_klein_t2i', title: 'Make a picture', summary: '', kind: 't2i', busy: false, seconds: 39 }, { id: 'huge', title: 'H', summary: '', kind: '', busy: false, seconds: null }], ...over });
    const list = [machine(), machine({ address: '192.0.2.9', name: 'SETUP', mode: 'admin', open: false }), machine({ address: '192.0.2.10', name: 'GONE', stale: true })];
    try {
        assert.deepEqual(comfyqM.openMachines(list).map((m) => [m.key, m.name, m.models.length]), [[`127.0.0.1:${port}`, 'AN-TEST', 2]], 'open and heard now only');
        const g = await comfyqM.guideFrom(list, `127.0.0.1:${port}`, 'image_flux3_klein_t2i');
        assert.deepEqual([g.machine, g.model, g.title, g.kind, g.seconds, g.description.length], ['AN-TEST', 'image_flux3_klein_t2i', 'Make a picture, slower but finer', 't2i', 39, 1500]);
        assert.deepEqual(g.guides, [{ label: 'Prompting basics', url: 'https://docs.example/prompting', tip: 'Medium first, then the scene.' }, { label: 'Bad link', url: null, tip: 't' }, { label: 'Spaces', url: null, tip: '' }],
            'a link is kept only when it is https; nothing else is a link');
        assert.deepEqual(g.inputs.map((i) => [i.key, i.type, i.required]), [['image', 'image', true], ['prompt', 'textarea', true], ['size', 'select', false], ['objdef', 'text', false], ['seed', 'number', false]],
            'in ComfyQ\'s order; a disabled, a bad key and an unknown type left out');
        assert.deepEqual([g.inputs.find((i) => i.key === 'size').options, g.inputs.find((i) => i.key === 'objdef').default], [['1:1', 2], null], 'an object is never a value');
        // Only a machine of the farm's own list, open now, serving that model.
        for (const [k, id, why] of [['192.0.2.9:' + port, 'image_flux3_klein_t2i', /not open/], [`127.0.0.1:${port}`, 'not_served', /does not serve/], [`127.0.0.1:${port}`, { a: 1 }, /does not serve/], ['10.0.0.1:3000', 'image_flux3_klein_t2i', /not open/]]) {
            assert.match((await comfyqM.guideFrom(list, k, id)).error, why, `${k} ${id}`);
        }
        assert.match((await comfyqM.guideFrom(list, `127.0.0.1:${port}`, 'huge')).error, /did not answer/, 'a body past the cap is no answer');
        assert.ok(!asked.some((u) => !u.startsWith('/workflows/')), 'nothing but ComfyQ\'s workflow paths');
        // The farm's routes: open, cross-origin, and a guide that throws answers 500 while the server goes on.
        let boom = false;
        const api = { list: () => comfyqM.openMachines(list), guide: async (m, id) => { if (boom) throw new Error('boom'); return comfyqM.guideFrom(list, m, id); } };
        const self = startSelfServer({ httpPort: 0, getSnapshot: () => ({ name: 'T' }), host: '127.0.0.1', comfyq: api });
        await new Promise((r) => { if (self.listening) r(); else self.once('listening', r); });
        const base = `http://127.0.0.1:${self.address().port}`;
        try {
            const l = await fetch(`${base}/lol/comfyq`);
            assert.deepEqual([l.status, l.headers.get('access-control-allow-origin'), (await l.json()).machines.length], [200, '*', 1]);
            const gr = await fetch(`${base}/lol/comfyq/guide?machine=${encodeURIComponent(`127.0.0.1:${port}`)}&model=image_flux3_klein_t2i`);
            assert.deepEqual([gr.status, (await gr.json()).title], [200, 'Make a picture, slower but finer']);
            assert.equal((await fetch(`${base}/lol/comfyq/guide?machine=x&model=y`)).status, 404);
            boom = true;
            const b = await fetch(`${base}/lol/comfyq/guide?machine=a&model=b`);
            assert.deepEqual([b.status, (await b.json()).error], [500, 'internal error']);
            assert.equal((await fetch(`${base}/lol/comfyq`)).status, 200, 'the server goes on');
        } finally { self.close(); }
        const off = startSelfServer({ httpPort: 0, getSnapshot: () => ({ name: 'T' }), host: '127.0.0.1', comfyq: { list: () => null, guide: async () => ({}) } });
        await new Promise((r) => { if (off.listening) r(); else off.once('listening', r); });
        try { assert.equal((await fetch(`http://127.0.0.1:${off.address().port}/lol/comfyq`)).status, 404, 'the plugin off: nothing listed'); } finally { off.close(); }
    } finally { await new Promise((r) => srv.close(r)); }
});

// A stand-in ComfyQ for step 3: Socket.IO's polling transport (Engine.IO v4) as ComfyQ's server answers it, its REST
// jobs (another person's job beside ours, with a name and a prompt that must never leave the plugin's process), /upload
// and /download. Made up: no machine's, no person's.
async function standInComfyq() {
    const http = require('http');
    const seen = { book: null, cancel: [], register: [], uploads: [], closed: 0 };
    const knobs = { confirm: true, outputType: 'image/png', jobId: 'job-ours' };
    const out = new Map();   // sid → packets waiting for the next poll
    let job = { id: 'job-ours', user_id: 'LlmOnLan', status: 'scheduled', phase: 'scheduled', time_slot: 2000, workflow_id: 'image_flux3_klein_t2i', progress: null, outputs: [], error_reason: null };
    const other = { id: 'job-other', user_id: 'Alice Secretname', status: 'processing', phase: 'executing', time_slot: 1000, workflow_id: 'image_flux3_klein_t2i', prompt: 'a private prompt nobody else may read', outputs: [] };
    const srv = http.createServer((req, res) => {
        let raw = []; req.on('data', (c) => raw.push(c));
        req.on('end', () => {
            const body = Buffer.concat(raw);
            const u = new URL(req.url, 'http://x');
            if (u.pathname === '/socket.io/') {
                const sid = u.searchParams.get('sid');
                if (!sid) { const id = `s${out.size + 1}`; out.set(id, []); res.writeHead(200); return res.end(`0${JSON.stringify({ sid: id, upgrades: [], pingInterval: 25000, pingTimeout: 20000 })}`); }
                if (req.method === 'POST') {
                    for (const p of body.toString('utf8').split('\x1e')) {
                        if (p === '40') out.get(sid).push(`40${JSON.stringify({ sid: 'x' + sid })}`, `42${JSON.stringify(['state_update', { jobs: [other], users: ['Alice Secretname'] }])}`, '2');
                        else if (p.startsWith('420')) { seen.book = JSON.parse(p.slice(3))[1]; out.get(sid).push(`42${JSON.stringify(['state_patch', { jobs: [other] }])}`, `430${JSON.stringify([{ ok: true, jobId: knobs.jobId }])}`); }
                        else if (p.startsWith('42')) { const [ev, arg] = JSON.parse(p.slice(2)); (ev === 'register_user' ? seen.register : seen.cancel).push(arg); }
                        else if (p === '41\x1e1' || p === '41' || p === '1') seen.closed++;
                    }
                    res.writeHead(200); return res.end('ok');
                }
                const q = out.get(sid) || []; out.set(sid, []);
                res.writeHead(200); return res.end(q.length ? q.join('\x1e') : '6');
            }
            const j = (o) => { res.writeHead(200, { 'content-type': 'application/json' }); res.end(JSON.stringify(o)); };
            if (u.pathname === '/federation/self') {
                if (!knobs.confirm) { res.writeHead(404); return res.end(); }
                return j({ v: 1, id: 'standin-1', name: 'AN-TEST', mode: 'student', apiPort: srv.address().port, accessLocked: false, servedWorkflows: [{ id: 'image_flux3_klein_t2i', title: 'T' }] });
            }
            if (u.pathname === '/jobs/job-ours') return j({ job });
            if (u.pathname === '/jobs') return j({ jobs: [other, job] });
            if (u.pathname === '/upload' && req.method === 'POST') { seen.uploads.push({ type: req.headers['content-type'], body: body.toString('latin1') }); return j({ filename: 'comfyq_session__1__llmonlan.png' }); }
            if (u.pathname === '/download/out/llmonlan_1.png') { res.writeHead(200, { 'content-type': knobs.outputType }); return res.end(Buffer.from('PNGBYTES')); }
            res.writeHead(404); res.end();
        });
    });
    await new Promise((r) => srv.listen(0, '127.0.0.1', r));
    return { srv, port: srv.address().port, seen, knobs, setJob: (o) => { job = { ...job, ...o }; } };
}

test('comfyq: thirty polls of waiting jobs at once ask a machine for its job list once, not thirty times (review 2026-12-24 L14)', async () => {
    const http = require('http');
    const seen = { one: 0, list: 0 };
    const jobs = Array.from({ length: 40 }, (_, i) => ({ id: `job-${i}`, status: i < 30 ? 'scheduled' : 'completed', workflow_id: 'w', time_slot: 1e12 + i }));
    const srv = http.createServer((req, res) => {
        const u = new URL(req.url, 'http://x');
        const j = (o) => { res.writeHead(200, { 'content-type': 'application/json' }); res.end(JSON.stringify(o)); };
        if (/^\/jobs\/[\w-]+$/.test(u.pathname)) { seen.one++; return j({ job: jobs.find((x) => x.id === u.pathname.split('/').pop()) }); }
        if (u.pathname === '/jobs') { seen.list++; return j({ jobs }); }
        res.writeHead(404); res.end();
    });
    await new Promise((r) => srv.listen(0, '127.0.0.1', r));
    const m = { address: '127.0.0.1', port: srv.address().port };
    try {
        const views = await Promise.all(Array.from({ length: 30 }, (_, i) => comfyqM.jobState(m, `job-${i}`)));
        assert.deepEqual([seen.one, seen.list], [30, 1], 'each job asked fresh; the list once');
        assert.deepEqual(views.map((v) => v.ahead).slice(0, 3).concat(views[29].ahead), [0, 1, 2, 29], 'the jobs ahead still counted for each');
        await new Promise((r) => setTimeout(r, 2100));
        await comfyqM.jobState(m, 'job-5');
        assert.equal(seen.list, 2, 'after 2 s, the list asked again');
    } finally { srv.close(); }
});

test('comfyq step 3: a booking through Socket.IO\'s polling by hand (no time slot: no priority), our job\'s state with only a count of the jobs ahead, a cancel under our name, a picture up under a name of ours', async () => {
    const st = await standInComfyq();
    const m = { name: 'AN-TEST', address: '127.0.0.1', port: st.port, open: true, stale: false, models: [{ id: 'image_flux3_klein_t2i' }] };
    try {
        assert.deepEqual(comfyqM.bookPayload('image_flux3_klein_t2i', 'a cat', { prompt: 'a cat', seed: 7, bad: { x: 1 }, '../k': 'v', image: 'comfyq_session__1__llmonlan.png' }),
            { prompt: 'a cat', params: { prompt: 'a cat', seed: 7, image: 'comfyq_session__1__llmonlan.png' }, user_id: 'LlmOnLan', workflow_id: 'image_flux3_klein_t2i' }, 'no scheduledTime: the next free slot, after the jobs already waiting');
        const b = await comfyqM.book(m, 'image_flux3_klein_t2i', 'a cat', { seed: 7 });
        assert.deepEqual(b, { ok: true, job: 'job-ours' });
        assert.deepEqual(st.seen.book, { prompt: 'a cat', params: { seed: 7 }, user_id: 'LlmOnLan', workflow_id: 'image_flux3_klein_t2i' });
        assert.ok(st.seen.closed >= 1, 'the session closed after');
        const v = await comfyqM.jobState(m, 'job-ours');
        assert.deepEqual(v, { status: 'scheduled', phase: 'scheduled', progress: null, startsAt: 2000, ahead: 1, outputs: [], error: null });
        assert.ok(!JSON.stringify(v).includes('Alice') && !JSON.stringify(v).includes('private'), 'another person\'s name and prompt never leave');
        st.setJob({ status: 'processing', phase: 'executing', progress: { stepsDone: 12, stepsTotal: 50 } });
        assert.deepEqual((await comfyqM.jobState(m, 'job-ours')).progress, { done: 12, total: 50 });
        st.setJob({ status: 'completed', phase: 'completed', progress: null, outputs: [{ kind: 'image', mime: 'image/png', filename: 'out/llmonlan_1.png', sizeBytes: 8 }, { kind: 'image', filename: '../etc/x' }, { kind: 'evil', mime: 'x', filename: 'a b.mp4' }] });
        assert.deepEqual((await comfyqM.jobState(m, 'job-ours')).outputs, [{ kind: 'image', mime: 'image/png', file: 'out/llmonlan_1.png', bytes: 8 }, { kind: 'binary', mime: 'application/octet-stream', file: 'a b.mp4', bytes: null }], 'a path that climbs is left out');
        assert.equal((await comfyqM.jobState(m, 'job-ours')).ahead, null, 'done: nothing ahead to count');
        assert.match((await comfyqM.jobState(m, 'nope')).error, /does not know/);
        assert.deepEqual(await comfyqM.cancel(m, 'job-ours'), { ok: true });
        assert.deepEqual([st.seen.register, st.seen.cancel], [['LlmOnLan'], ['job-ours']], 'registered under the name the job was booked with, then cancelled');
        const up = await comfyqM.upload(m, 'image/png', Buffer.from('PICTURE'));
        assert.deepEqual(up, { ok: true, file: 'comfyq_session__1__llmonlan.png' });
        assert.ok(st.seen.uploads[0].type.startsWith('multipart/form-data; boundary=') && st.seen.uploads[0].body.includes('filename="llmonlan.png"') && st.seen.uploads[0].body.includes('PICTURE'), 'the file field, under our name');
        assert.match((await comfyqM.upload(m, 'image/gif', Buffer.from('x'))).error, /PNG, JPEG or WebP/);
        // A machine that does not confirm itself (its /federation/self silent: a forged datagram's address): nothing goes.
        st.knobs.confirm = false;
        assert.match((await comfyqM.upload(m, 'image/png', Buffer.from('PICTURE'))).error, /did not confirm/);
        assert.match((await comfyqM.handleRpc({ list: () => [m] }, { op: 'book', machine: `127.0.0.1:${st.port}`, model: 'image_flux3_klein_t2i' })).error, /did not confirm/);
        assert.equal(st.seen.uploads.length, 1, 'no second picture went');
        st.knobs.confirm = true;
        assert.match((await comfyqM.upload(m, 'image/png', Buffer.alloc(0))).error, /30 MB/);
        // The plugin process's answers: a machine of its own list only, a model it serves only.
        const table = { list: () => [m] };
        assert.match((await comfyqM.handleRpc(table, { op: 'book', machine: '10.0.0.1:3000', model: 'image_flux3_klein_t2i' })).error, /not open/);
        assert.match((await comfyqM.handleRpc(table, { op: 'book', machine: `127.0.0.1:${st.port}`, model: 'other' })).error, /does not serve/);
        assert.deepEqual(await comfyqM.handleRpc(table, { op: 'book', machine: `127.0.0.1:${st.port}`, model: 'image_flux3_klein_t2i', prompt: 'x' }), { ok: true, job: 'job-ours' });
    } finally { await new Promise((r) => st.srv.close(r)); }
});

test('comfyq step 3, the farm\'s routes: the password when set, the job\'s state, cancel and result for the address that booked it only, the preflight answered, a failure answered', async () => {
    const { startSelfServer } = require('../src/selfServer');
    const st = await standInComfyq();
    const machine = { name: 'AN-TEST', address: '127.0.0.1', port: st.port, open: true, stale: false, mode: 'student', models: [{ id: 'image_flux3_klein_t2i', title: 'T' }] };
    let password = null;
    const table = { list: () => [machine] };
    const rpc = { call: (msg) => comfyqM.handleRpc(table, msg) };
    const gen = comfyqM.makeGenerate({ machines: () => [machine], rpc: () => rpc, password: () => password });
    const self = startSelfServer({ httpPort: 0, getSnapshot: () => ({ name: 'T' }), host: '127.0.0.1', comfyq: { ...gen, list: () => comfyqM.openMachines([machine]), guide: async () => ({}) } });
    await new Promise((r) => { if (self.listening) r(); else self.once('listening', r); });
    const base = `http://127.0.0.1:${self.address().port}`;
    const key = `127.0.0.1:${st.port}`;
    const post = (p, body, headers = {}) => fetch(base + p, { method: 'POST', headers: { 'content-type': 'application/json', ...headers }, body: JSON.stringify(body) });
    try {
        const pre = await fetch(`${base}/lol/comfyq/book`, { method: 'OPTIONS' });
        assert.deepEqual([pre.status, pre.headers.get('access-control-allow-origin'), pre.headers.get('access-control-allow-headers')], [204, '*', 'authorization, content-type']);
        const up = await fetch(`${base}/lol/comfyq/upload?machine=${encodeURIComponent(key)}`, { method: 'POST', headers: { 'content-type': 'image/png' }, body: Buffer.from('PICTURE') });
        assert.deepEqual([up.status, (await up.json()).file], [200, 'comfyq_session__1__llmonlan.png']);
        const bk = await post('/lol/comfyq/book', { machine: key, model: 'image_flux3_klein_t2i', prompt: 'a cat', params: { image: 'comfyq_session__1__llmonlan.png' } });
        assert.deepEqual([bk.status, await bk.json()], [200, { ok: true, job: 'job-ours' }]);
        st.setJob({ status: 'completed', phase: 'completed', outputs: [{ kind: 'image', mime: 'image/png', filename: 'out/llmonlan_1.png', sizeBytes: 8 }] });
        const jb = await fetch(`${base}/lol/comfyq/job?machine=${encodeURIComponent(key)}&job=job-ours`);
        assert.deepEqual([jb.status, (await jb.json()).outputs.map((o) => o.file)], [200, ['out/llmonlan_1.png']]);
        const res = await fetch(`${base}/lol/comfyq/output?machine=${encodeURIComponent(key)}&job=job-ours&file=${encodeURIComponent('out/llmonlan_1.png')}`);
        assert.deepEqual([res.status, res.headers.get('content-type'), Buffer.from(await res.arrayBuffer()).toString()], [200, 'image/png', 'PNGBYTES'], 'the result, relayed');
        assert.deepEqual([res.headers.get('x-content-type-options'), res.headers.get('content-disposition')], ['nosniff', 'attachment']);
        st.knobs.outputType = 'text/html';
        const html = await fetch(`${base}/lol/comfyq/output?machine=${encodeURIComponent(key)}&job=job-ours&file=${encodeURIComponent('out/llmonlan_1.png')}`);
        assert.equal(html.headers.get('content-type'), 'application/octet-stream', 'a picture the machine calls a page is never served as one on the panel\'s origin');
        await html.arrayBuffer();
        assert.equal((await fetch(`${base}/lol/comfyq/output?machine=${encodeURIComponent(key)}&job=job-ours&file=${encodeURIComponent('out/other.png')}`)).status, 404, 'a file the job did not list');
        // Another address: not its job (the gate's own rule, an address a person).
        const other = comfyqM.makeGenerate({ machines: () => [machine], rpc: () => rpc });
        assert.match((await other.job('192.0.2.77', key, 'job-ours')).error, /No such job of yours/);
        assert.deepEqual([gen.output('192.0.2.77', key, 'job-ours', 'out/llmonlan_1.png'), (await gen.cancel('192.0.2.77', key, 'job-ours')).ok], [null, false]);
        const cn = await post('/lol/comfyq/cancel', { machine: key, job: 'job-ours' });
        assert.equal(cn.status, 200);
        // One job waiting or running per address: a second booking while the first waits is refused.
        st.setJob({ status: 'scheduled', phase: 'scheduled', outputs: [] });
        const gen2 = comfyqM.makeGenerate({ machines: () => [machine], rpc: () => rpc });
        assert.equal((await gen2.book('192.0.2.30', { machine: key, model: 'image_flux3_klein_t2i', prompt: 'a' })).ok, true);
        const refused = (await gen2.book('192.0.2.30', { machine: key, model: 'image_flux3_klein_t2i', prompt: 'b' })).error;
        assert.match(refused, /a job waiting or running/);
        // Said for every client (review 2026-12-24 L10): Open WebUI has no "cancel" to write, so the farm never asks for it.
        assert.match(refused, /from this computer: wait for it to end, or cancel it where you started it\./, 'words every client can follow');
        assert.doesNotMatch(refused, /write “cancel”/, 'LOL Vibe\'s own word is LOL Vibe\'s to say');
        st.knobs.jobId = 'job-other-person';
        assert.deepEqual(await gen2.book('192.0.2.31', { machine: key, model: 'image_flux3_klein_t2i', prompt: 'c' }), { ok: true, job: 'job-other-person' }, 'another address is another person');
        assert.match((await gen2.book('192.0.2.30', { machine: key, model: 'image_flux3_klein_t2i', prompt: 'b2' })).error, /a job waiting or running/, 'the first still waits');
        assert.equal((await gen2.cancel('192.0.2.30', key, 'job-ours')).ok, true);
        st.knobs.jobId = 'job-third';
        assert.deepEqual(await gen2.book('192.0.2.30', { machine: key, model: 'image_flux3_klein_t2i', prompt: 'd' }), { ok: true, job: 'job-third' }, 'cancelled: it may book again');
        // The password: none → open; set → a request without it is refused, with it taken.
        password = 'pw-farm';
        assert.equal((await post('/lol/comfyq/book', { machine: key, model: 'image_flux3_klein_t2i', prompt: 'x' })).status, 401);
        assert.equal((await post('/lol/comfyq/book', { machine: key, model: 'image_flux3_klein_t2i', prompt: 'x' }, { authorization: 'Bearer pw-farm' })).status, 200);
        // A body past the cap, bad JSON, a thrown handler: answered, the server going on.
        assert.equal((await fetch(`${base}/lol/comfyq/upload?machine=${encodeURIComponent(key)}`, { method: 'POST', headers: { authorization: 'Bearer pw-farm', 'content-type': 'image/png' }, body: Buffer.alloc(31 * 1024 * 1024) })).status, 413);
        assert.equal((await fetch(`${base}/lol/comfyq/book`, { method: 'POST', headers: { authorization: 'Bearer pw-farm' }, body: '[1,2' })).status, 400);
    } finally { self.close(); await new Promise((r) => st.srv.close(r)); }
    const boom = startSelfServer({ httpPort: 0, getSnapshot: () => ({ name: 'T' }), host: '127.0.0.1', comfyq: { list: () => [{}], password: () => null, book: async () => { throw new Error('boom'); } } });
    await new Promise((r) => { if (boom.listening) r(); else boom.once('listening', r); });
    const b2 = `http://127.0.0.1:${boom.address().port}`;
    try {
        const r = await fetch(`${b2}/lol/comfyq/book`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{}' });
        assert.deepEqual([r.status, (await r.json()).error], [500, 'internal error']);
        assert.equal((await fetch(`${b2}/lol/comfyq/job?machine=a&job=b`)).status, 500, 'a missing handler is a throw too: answered');
        assert.equal((await fetch(`${b2}/lol/self`)).status, 200, 'the server goes on');
    } finally { boom.close(); }
});

test('comfyq step 3, the real path: the plugin\'s own process, started by the registry, books through its IPC channel for the farm (a machine added by its address)', async () => {
    const st = await standInComfyq();
    const key = `127.0.0.1:${st.port}`;
    const c = defaultConfig();
    c.comfyq = { enabled: true, hosts: [key] };
    const svc = makeServices().find((x) => x.id === 'comfyq');
    const log = { step() {}, ok() {}, warn() {}, err() {}, childPrefix: () => () => {} };
    const res = await svc.start(c, { log });
    try {
        assert.equal(res.ok, true, res.message);
        await waitFor(() => (svc.ctx.machines || []).some((m) => `${m.address}:${m.port}` === key), 12000, 'the added address to be listed');
        const r = await svc.ctx.rpc.call({ op: 'book', machine: key, model: 'image_flux3_klein_t2i', prompt: 'a cube', params: { seed: 3 } });
        assert.deepEqual(r, { ok: true, job: 'job-ours' });
        assert.deepEqual(st.seen.book, { prompt: 'a cube', params: { seed: 3 }, user_id: 'LlmOnLan', workflow_id: 'image_flux3_klein_t2i' });
        const j = await svc.ctx.rpc.call({ op: 'job', machine: key, job: 'job-ours' });
        assert.deepEqual([j.status, j.ahead], ['scheduled', 1]);
        assert.ok(!JSON.stringify(j).includes('Alice'), 'nothing of another person crosses the channel');
        assert.match((await svc.ctx.rpc.call({ op: 'book', machine: '10.0.0.9:3000', model: 'x' })).error, /not open/);
    } finally { await svc.stop(); await new Promise((r) => st.srv.close(r)); }
    assert.match((await svc.ctx.rpc.call({ op: 'job', machine: key, job: 'job-ours' })).error, /off on this farm/, 'stopped: an answer, not a wait');
});

test('comfyq: the plugin\'s own process takes the panel\'s addresses over its channel and lists what answers in seconds; a bad list changes nothing', async () => {
    const st = await standInComfyq();
    const key = `127.0.0.1:${st.port}`;
    const c = defaultConfig();
    c.comfyq = { enabled: true, hosts: [] };
    const svc = makeServices().find((x) => x.id === 'comfyq');
    const out = [];
    const log = { step() {}, ok() {}, warn() {}, err() {}, childPrefix: () => (d) => out.push(String(d)) };
    const res = await svc.start(c, { log });
    try {
        assert.equal(res.ok, true, res.message);
        assert.deepEqual(svc.ctx.machines, []);
        svc.ctx.child.send({ hosts: ['not an address!', key] });
        await new Promise((r) => setTimeout(r, 300));
        assert.ok(!out.join('').includes('asking'), 'a list with a bad entry is refused whole (the farm checks it first)');
        const t0 = Date.now();
        svc.ctx.child.send({ hosts: [key] });
        await waitFor(() => (svc.ctx.machines || []).some((m) => `${m.address}:${m.port}` === key), 4000, 'the added address to be listed');
        assert.ok(Date.now() - t0 < 4000, 'without waiting for the 30 s probe or a restart');
        assert.ok(out.join('').includes('asking 1 added address'), 'said in the farm log');
        const r = await svc.ctx.rpc.call({ op: 'job', machine: key, job: 'job-none' });
        assert.ok(r && typeof r === 'object', 'the channel still answers the farm\'s questions');
    } finally { await svc.stop(); await new Promise((r) => st.srv.close(r)); }
});

test('panel: ComfyQ\'s addresses added by hand: a field while the plugin is on (also while it starts), each address with whether it answers and its Remove; Add and Remove send the whole list', async () => {
    const posts = [];
    const render = loadPanel({ fetch: async (url, o) => { posts.push([url, o && o.body]); return { status: 200, json: async () => ({ ok: true }) }; } });
    const plug = (on) => ({ comfyq: { label: 'ComfyQ (pictures, video, sound)', runsOn: 'farm', enabled: on, healthy: on } });
    assert.ok(!render(adminState({ plugins: plug(false), comfyq: null, comfyqHosts: ['10.10.16.58'] })).includes('id="cq-host"'), 'off: no field');
    const starting = render(adminState({ plugins: plug(true), comfyq: null, comfyqHosts: ['10.10.16.58'] }));
    assert.ok(starting.includes('id="cq-host"') && starting.includes('10.10.16.58 · no answer yet'), 'starting: the field and the address');
    const machine = { id: 'i', name: 'AN-ONE', address: '10.10.16.58', port: 3000, open: true, stale: false, locked: false, models: [] };
    const on = adminState({ plugins: plug(true), comfyq: { machines: [machine, { ...machine, name: 'AN-TWO', address: 'an-two', port: 3001, stale: true }] }, comfyqHosts: ['10.10.16.58', 'AN-TWO:3001', 'x.lan'] });
    const html = render(on);
    assert.ok(html.includes('10.10.16.58 · answers'), 'heard at that address and port');
    assert.ok(html.includes('AN-TWO:3001 · no answer yet'), 'stale: no answer for 30 s');
    assert.ok(html.includes('x.lan · no answer yet'));
    assert.equal((html.match(/data-cqdel=/g) || []).length, 3, 'a Remove for each');
    assert.ok(html.includes('aria-label="A ComfyQ machine\'s address"'), 'the field is named');
    // Add: the typed address after the others; Remove: the list without it. The farm checks and keeps them.
    const inp = render.el('#app #cq-host');
    inp.value = ' 10.10.17.79 ';
    render.el('#app button[data-cqadd]').onclick();
    await new Promise((r) => setTimeout(r, 10));
    const sent = posts.filter(([u]) => u === '/lol/admin/comfyq/hosts').map(([, b]) => JSON.parse(b));
    assert.deepEqual(sent, [{ hosts: ['10.10.16.58', 'AN-TWO:3001', 'x.lan', '10.10.17.79'] }]);
    inp.value = '';
    render.el('#app button[data-cqadd]').onclick();
    await new Promise((r) => setTimeout(r, 10));
    assert.equal(posts.filter(([u]) => u === '/lol/admin/comfyq/hosts').length, 1, 'an empty field sends nothing');
});

test('panel: the ComfyQ row says what the plugin does and what Generate sends, and lists the machines heard, another machine\'s words escaped', () => {
    const render = loadPanel();
    const plug = (on) => ({ comfyq: { label: 'ComfyQ (pictures, video, sound)', runsOn: 'farm', enabled: on, healthy: on } });
    const off = render(adminState({ plugins: plug(false), comfyq: null }));
    // What Generate sends, as privacy.md says it (the panel walked on 2026-12-21 still said "nothing about a person").
    assert.ok(off.includes('the pictures they attach and the name LlmOnLan through this farm, which keeps nothing, to the ComfyQ machine they choose'), 'what it sends, before a press');
    assert.ok(off.includes('shows the start of the prompt to this network while the job waits or runs'), 'and what that machine keeps and shows');
    assert.ok(!off.includes('nothing about a person') && !off.includes('not built yet'), 'no sentence the step 3 made false');
    assert.ok(!off.includes('No ComfyQ machine heard yet'), 'off: no list');
    const none = render(adminState({ plugins: plug(true), comfyq: { machines: [] } }));
    assert.ok(none.includes('No ComfyQ machine heard yet (each one announces itself every 5 seconds).'));
    const m = (over) => ({
        id: 'i', name: 'AN-ONE', address: '192.0.2.5', port: 3000, mode: 'student', locked: false, open: true, stale: false,
        models: [{ id: 'a', title: 'Make a picture', summary: '', kind: 't2i', busy: false, seconds: 39 }, { id: 'b', title: 'Make a sound', summary: '', kind: 'audio', busy: false, seconds: 6 }],
        ...over,
    });
    const some = render(adminState({ plugins: plug(true), comfyq: { machines: [
        m(), m({ name: 'AN-SETUP', mode: 'admin', open: false }), m({ name: 'AN-LOCKED', locked: true, open: false }), m({ name: 'AN-GONE', stale: true }),
        m({ name: '<img src=x onerror=1>', models: [{ id: 'c', title: '<script>alert(1)</script>', summary: '', kind: '', busy: false, seconds: null }] }),
    ] } }));
    assert.ok(some.includes('<b>AN-ONE</b>: 2 models (Make a picture, Make a sound)'));
    assert.ok(some.includes('<b>AN-SETUP</b>: being set up, takes no bookings'));
    assert.ok(some.includes('<b>AN-LOCKED</b>: locked by a password'));
    assert.ok(some.includes('<b>AN-GONE</b>: not heard for 30 seconds'));
    assert.ok(some.includes('<b>&lt;img src=x onerror=1&gt;</b>: 1 model (&lt;script&gt;alert(1)&lt;/script&gt;)'), 'a name and a title are text');
    assert.ok(!some.includes('<img src=x') && !some.includes('<script>alert'), 'never markup');
});

// ---- the message bus (src/bus.js, plan §8d P3b) ------------------------------------------------
// Real sockets on ephemeral ports (port 0), bound to 127.0.0.1 — never 1883/8893/9001.
const busMod = require('../src/bus');

const mqttStr = (s) => { const b = Buffer.from(s); return Buffer.concat([Buffer.from([b.length >> 8, b.length & 255]), b]); };
function mqttConnectPkt(id, { user = null, pass = null, keepAlive = 60 } = {}) {
    const flags = 0x02 | (user != null ? 0x80 : 0) | (pass != null ? 0x40 : 0);
    return busMod.mqttPacket(0x10, Buffer.concat([mqttStr('MQTT'), Buffer.from([4, flags, keepAlive >> 8, keepAlive & 255]), mqttStr(id),
        user != null ? mqttStr(user) : Buffer.alloc(0), pass != null ? mqttStr(pass) : Buffer.alloc(0)]));
}
const mqttPubPkt = (topic, payload, qos = 0, pid = 1) => busMod.mqttPacket(0x30 | (qos << 1),
    Buffer.concat([mqttStr(topic), qos ? Buffer.from([pid >> 8, pid & 255]) : Buffer.alloc(0), Buffer.from(payload)]));
const pubOf = (p) => { const n = p.body.readUInt16BE(0); return { topic: p.body.toString('utf8', 2, 2 + n), payload: p.body.toString('utf8', 2 + n) }; };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function waitFor(fn, ms = 2000, what = 'condition') {
    const t0 = Date.now();
    while (!(await fn())) { if (Date.now() - t0 > ms) throw new Error(`timed out waiting for ${what}`); await sleep(20); }
}

// A raw-socket MQTT client, written by hand: `next(type)` resolves with the next packet of that type.
function mqttRaw(port) {
    const net = require('net');
    return new Promise((resolve, reject) => {
        const sock = net.connect(port, '127.0.0.1');
        sock.setNoDelay(true);
        let buf = Buffer.alloc(0);
        const got = [];
        const waiters = [];
        let closed = false;
        const pump = () => {
            for (let i = 0; i < waiters.length; i++) {
                const j = got.findIndex((p) => p.type === waiters[i].type);
                if (j >= 0) { waiters[i].resolve(got.splice(j, 1)[0]); waiters.splice(i--, 1); }
            }
        };
        const parseOne = () => {
            if (buf.length < 2) return false;
            let len = 0; let mult = 1; let i = 1; let byte;
            do { if (i >= buf.length) return false; byte = buf[i++]; len += (byte & 127) * mult; mult *= 128; } while (byte & 128);
            if (buf.length < i + len) return false;
            got.push({ type: buf[0] >> 4, flags: buf[0] & 15, body: buf.subarray(i, i + len) });
            buf = buf.subarray(i + len);
            return true;
        };
        sock.on('data', (d) => { buf = Buffer.concat([buf, d]); while (parseOne()); pump(); });
        sock.on('close', () => { closed = true; });
        sock.on('error', () => {});
        const c = {
            sock, got,
            closed: () => closed,
            send: (b) => sock.write(b),
            next: (type, ms = 3000) => new Promise((res, rej) => {
                const w = { type, resolve: res };
                waiters.push(w);
                pump();
                setTimeout(() => { const k = waiters.indexOf(w); if (k >= 0) { waiters.splice(k, 1); rej(new Error(`no MQTT packet of type ${type} within ${ms} ms`)); } }, ms);
            }),
            async connect(id, opts) { sock.write(mqttConnectPkt(id, opts)); return (await c.next(2)).body[1]; },
            async sub(filter, pid = 1) {
                sock.write(busMod.mqttPacket(0x82, Buffer.concat([Buffer.from([pid >> 8, pid & 255]), mqttStr(filter), Buffer.from([0])])));
                return [...(await c.next(9)).body.subarray(2)];
            },
            end: () => sock.destroy(),
        };
        sock.once('connect', () => resolve(c));
        sock.once('error', reject);
    });
}

async function withBus(opts, fn) {
    const lines = [];
    const b = busMod.startBus({ host: '127.0.0.1', mqttPort: 0, wsPort: 0, oscPort: 0, log: (l) => lines.push(String(l)), ...opts });
    const ports = await b.ready;
    try { await fn(ports, b, lines); } finally { await b.close(); }
}

function wsOpen(url) {
    return new Promise((resolve, reject) => {
        const w = new WebSocket(url);
        w.onopen = () => resolve(w);
        w.onerror = () => reject(new Error('refused'));
    });
}
function wsNext(w, pred, ms = 3000) {
    return new Promise((resolve, reject) => {
        const h = (e) => { const m = JSON.parse(e.data); if (pred(m)) { w.removeEventListener('message', h); resolve(m); } };
        w.addEventListener('message', h);
        setTimeout(() => { w.removeEventListener('message', h); reject(new Error('no matching WebSocket message')); }, ms);
    });
}

async function udpSocket() {
    const s = require('dgram').createSocket('udp4');
    await new Promise((r) => s.bind(0, '127.0.0.1', r));
    s.got = [];
    s.on('message', (b) => { try { s.got.push(...busMod.oscDecode(b)); } catch { /* not OSC */ } });
    return s;
}

test('bus: topic filters, the payload rule, OSC encode/decode', () => {
    const m = busMod.topicMatches;
    assert.ok(m('sensors/+/light', 'sensors/esp1/light'));
    assert.ok(!m('sensors/+/light', 'sensors/esp1/temp'));
    assert.ok(!m('sensors/+/light', 'sensors/esp1/light/x'));
    assert.ok(m('sensors/#', 'sensors/esp1/light') && m('sensors/#', 'sensors'), '# is the rest AND the parent');
    assert.ok(m('#', 'a/b') && !m('#', '$SYS/x') && !m('+/x', '$SYS/x'), '$ topics stay out of wildcards');
    assert.ok(m('a/b', 'a/b') && !m('a/b', 'a/b/c') && m('+/+', 'a/b'));
    for (const f of ['a/#', '#', '+', 'a/+/b', 'a//b']) assert.ok(busMod.validFilter(f), f);
    for (const f of ['a/#/b', 'a#', 'a/b+', '', 5, null]) assert.ok(!busMod.validFilter(f), String(f));
    for (const t of ['a/+', 'a/#', '', 7]) assert.ok(!busMod.validTopic(t), String(t));
    assert.deepEqual(busMod.toData(Buffer.from('{"light":5}')), { light: 5 });
    assert.equal(busMod.toData(Buffer.from('on')), 'on', 'not JSON → the text');
    assert.equal(busMod.toPayload('on').toString(), 'on', 'a string goes to MQTT as itself');
    assert.equal(busMod.toPayload(0.5).toString(), '0.5');
    assert.equal(busMod.toPayload({ a: [1, true] }).toString(), '{"a":[1,true]}');
    assert.deepEqual(busMod.oscDecode(busMod.oscEncode('/x', [1, 0.1, 's', true, false])), [{ address: '/x', args: [1, 0.1, 's', true, false] }]);
    assert.deepEqual(busMod.oscDecode(busMod.oscEncode('/o', { light: 5 })), [{ address: '/o', args: ['{"light":5}'] }], 'an object → its JSON text');
    assert.deepEqual(busMod.oscDecode(busMod.oscEncode('/bang', null)), [{ address: '/bang', args: [] }]);
    // A bundle of two messages gives both.
    const el = (b) => Buffer.concat([Buffer.from([0, 0, 0, b.length]), b]);
    const bundle = Buffer.concat([Buffer.from('#bundle\0'), Buffer.alloc(8), el(busMod.oscEncode('/a', 1)), el(busMod.oscEncode('/b', 'x'))]);
    assert.deepEqual(busMod.oscDecode(bundle), [{ address: '/a', args: [1] }, { address: '/b', args: ['x'] }]);
    assert.throws(() => busMod.oscDecode(Buffer.from('/x\0\0,b\0\0\0\0\0\1z\0\0\0')), /unsupported OSC type b/);
});

test('bus MQTT: + and # subscribers, QoS 1 → PUBACK, PINGREQ → PINGRESP, a packet split inside its length still parses', async () => {
    await withBus({}, async (p) => {
        const a = await mqttRaw(p.mqtt);
        const all = await mqttRaw(p.mqtt);
        const pub = await mqttRaw(p.mqtt);
        try {
            assert.equal(await a.connect('a'), 0);
            assert.equal(await all.connect('all'), 0);
            assert.equal(await pub.connect('pub'), 0);
            assert.deepEqual(await a.sub('sensors/+/light'), [0]);
            assert.deepEqual(await all.sub('sensors/#', 2), [0]);
            assert.deepEqual(await a.sub('bad/#/filter', 3), [0x80], 'an invalid filter → SUBACK failure');
            pub.send(mqttPubPkt('sensors/esp1/light', '{"light":512}'));
            assert.deepEqual(pubOf(await a.next(3)), { topic: 'sensors/esp1/light', payload: '{"light":512}' });
            assert.deepEqual(pubOf(await all.next(3)), { topic: 'sensors/esp1/light', payload: '{"light":512}' });
            // QoS 1: acknowledged with the same packet id, delivered at QoS 0.
            pub.send(mqttPubPkt('sensors/esp1/temp', '21', 1, 0x1234));
            const ack = await pub.next(4);
            assert.deepEqual([...ack.body], [0x12, 0x34]);
            const d = await all.next(3);
            assert.equal(d.flags, 0, 'delivered at QoS 0');
            assert.deepEqual(pubOf(d), { topic: 'sensors/esp1/temp', payload: '21' });
            // A 300-byte payload needs two remaining-length bytes: split the packet between them.
            const big = mqttPubPkt('sensors/esp2/light', 'x'.repeat(300));
            pub.send(big.subarray(0, 2));
            await sleep(60);
            pub.send(big.subarray(2, 40));
            await sleep(60);
            pub.send(big.subarray(40));
            const got = pubOf(await a.next(3));
            assert.equal(got.topic, 'sensors/esp2/light');
            assert.equal(got.payload.length, 300);
            await sleep(100);
            assert.equal(a.got.filter((x) => x.type === 3).length, 0, 'the temp topic never reached the +/light subscriber');
            pub.send(Buffer.from([0xc0, 0]));
            await pub.next(13);
            // A packet over the 64 KB cap ends the connection.
            pub.send(mqttPubPkt('sensors/huge', 'x'.repeat(busMod.MAX_PACKET + 1)));
            await waitFor(() => pub.closed(), 2000, 'the oversize publisher to be dropped');
        } finally { a.end(); all.end(); pub.end(); }
    });
});

test('bus MQTT: a keyed bus wants user "lol" + the farm password (CONNACK 5 otherwise); a same-id reconnect replaces the old session', async () => {
    await withBus({ key: 'pw-farm' }, async (p) => {
        const tries = [[{}, 5], [{ user: 'lol', pass: 'nope' }, 5], [{ user: 'bob', pass: 'pw-farm' }, 5], [{ user: 'lol', pass: 'pw-farm' }, 0]];
        for (const [opts, code] of tries) {
            const c = await mqttRaw(p.mqtt);
            try { assert.equal(await c.connect('k', opts), code, JSON.stringify(opts)); } finally { c.end(); }
        }
        const first = await mqttRaw(p.mqtt);
        const second = await mqttRaw(p.mqtt);
        try {
            assert.equal(await first.connect('board1', { user: 'lol', pass: 'pw-farm' }), 0);
            assert.equal(await second.connect('board1', { user: 'lol', pass: 'pw-farm' }), 0);
            await waitFor(() => first.closed(), 2000, 'the old board1 session to end');
            assert.equal(second.closed(), false);
        } finally { first.end(); second.end(); }
    });
});

test('bus MQTT: a client silent past 1.5× its keep-alive is dropped', async () => {
    await withBus({}, async (p) => {
        const quiet = await mqttRaw(p.mqtt);
        const pinging = await mqttRaw(p.mqtt);
        try {
            assert.equal(await quiet.connect('quiet', { keepAlive: 1 }), 0);
            assert.equal(await pinging.connect('pinging', { keepAlive: 1 }), 0);
            const t0 = Date.now();
            const pinger = setInterval(() => pinging.send(Buffer.from([0xc0, 0])), 500);
            try { await waitFor(() => quiet.closed(), 4000, 'the silent client to be dropped'); } finally { clearInterval(pinger); }
            assert.ok(Date.now() - t0 >= 1400, 'not before 1.5 s');
            assert.equal(pinging.closed(), false, 'a client that pings stays');
        } finally { quiet.end(); pinging.end(); }
    });
});

test('bus WebSocket: ?key on a keyed bus, sub gets an MQTT publish as {topic,data}, a pub reaches MQTT', async () => {
    await withBus({ key: 'pw-farm' }, async (p) => {
        await assert.rejects(wsOpen(`ws://127.0.0.1:${p.ws}/`), /refused/, 'no key → 401');
        await assert.rejects(wsOpen(`ws://127.0.0.1:${p.ws}/?key=wrong`), /refused/, 'a wrong key → 401');
        const w = await wsOpen(`ws://127.0.0.1:${p.ws}/?key=pw-farm`);
        const m = await mqttRaw(p.mqtt);
        try {
            assert.equal(await m.connect('m', { user: 'lol', pass: 'pw-farm' }), 0);
            assert.deepEqual(await m.sub('lol/board1/led'), [0]);
            w.send(JSON.stringify({ sub: 'sensors/#' }));
            assert.deepEqual(await wsNext(w, (x) => 'subscribed' in x), { subscribed: 'sensors/#' });
            m.send(mqttPubPkt('sensors/esp1/light', '{"light":512}'));
            assert.deepEqual(await wsNext(w, (x) => 'topic' in x), { topic: 'sensors/esp1/light', data: { light: 512 } });
            m.send(mqttPubPkt('sensors/esp1/name', 'kitchen'));
            assert.deepEqual(await wsNext(w, (x) => 'topic' in x), { topic: 'sensors/esp1/name', data: 'kitchen' }, 'not JSON → the text');
            w.send(JSON.stringify({ pub: 'lol/board1/led', data: 0.5 }));
            assert.deepEqual(pubOf(await m.next(3)), { topic: 'lol/board1/led', payload: '0.5' });
            w.send(JSON.stringify({ pub: 'lol/board1/led', data: 'on' }));
            assert.deepEqual(pubOf(await m.next(3)), { topic: 'lol/board1/led', payload: 'on' }, 'a string goes as itself');
            w.send(JSON.stringify({ pub: 'bad/#', data: 1 }));
            assert.ok((await wsNext(w, (x) => 'error' in x)).error.includes('cannot publish'));
            w.send('not json');
            assert.ok('error' in await wsNext(w, (x) => 'error' in x));
        } finally { w.close(); m.end(); }
        const open = await fetch(`http://127.0.0.1:${p.ws}/health`);
        assert.equal(open.status, 200, 'the farm probe needs no key');
        assert.equal((await open.json()).bus, true);
    });
});

test('bus WebSocket: fragmented frames are reassembled; over 64 KB closes with 1009; unmasked frames close with 1002', async () => {
    const net = require('net');
    const crypto = require('crypto');
    const frame = (fin, op, payload) => {   // a client frame, masked
        const mask = crypto.randomBytes(4);
        const n = payload.length;
        const head = n < 126 ? Buffer.from([(fin ? 0x80 : 0) | op, 0x80 | n])
            : n < 65536 ? Buffer.from([(fin ? 0x80 : 0) | op, 0x80 | 126, n >> 8, n & 255])
                : Buffer.concat([Buffer.from([(fin ? 0x80 : 0) | op, 0x80 | 127, 0, 0, 0, 0]), (() => { const b = Buffer.alloc(4); b.writeUInt32BE(n); return b; })()]);
        const body = Buffer.from(payload);
        for (let i = 0; i < body.length; i++) body[i] ^= mask[i & 3];
        return Buffer.concat([head, mask, body]);
    };
    const rawWs = (port) => new Promise((resolve) => {
        const s = net.connect(port, '127.0.0.1', () => s.write(`GET / HTTP/1.1\r\nHost: x\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Key: ${crypto.randomBytes(16).toString('base64')}\r\nSec-WebSocket-Version: 13\r\n\r\n`));
        s.data = Buffer.alloc(0);
        s.on('data', (d) => { s.data = Buffer.concat([s.data, d]); if (!s.upgraded && s.data.includes('\r\n\r\n')) { s.upgraded = true; s.data = s.data.subarray(s.data.indexOf('\r\n\r\n') + 4); resolve(s); } });
        s.on('error', () => {});
        s.on('close', () => { s.gone = true; });
    });
    await withBus({}, async (p) => {
        const w = await wsOpen(`ws://127.0.0.1:${p.ws}/`);
        const s = await rawWs(p.ws);
        try {
            w.send(JSON.stringify({ sub: 'frag/#' }));
            await wsNext(w, (x) => 'subscribed' in x);
            const msg = JSON.stringify({ pub: 'frag/t', data: { a: 'b' } });
            s.write(frame(false, 1, msg.slice(0, 5)));
            s.write(frame(false, 0, msg.slice(5, 12)));
            s.write(frame(true, 9, 'hi'));                        // a ping between the fragments is allowed
            s.write(frame(true, 0, msg.slice(12)));
            assert.deepEqual(await wsNext(w, (x) => 'topic' in x), { topic: 'frag/t', data: { a: 'b' } });
            await waitFor(() => s.data.includes(Buffer.from([0x8a, 2, 0x68, 0x69])), 2000, 'the pong');
            s.write(frame(false, 1, 'x'.repeat(40000)));
            s.write(frame(true, 0, 'x'.repeat(30000)));
            await waitFor(() => s.gone, 2000, 'the oversize message to close the socket');
            assert.ok(s.data.includes(Buffer.from([0x88, 2, 0x03, 0xf1])), 'close 1009');
            const u = await rawWs(p.ws);
            u.write(Buffer.from([0x81, 2, 0x68, 0x69]));          // unmasked
            await waitFor(() => u.gone, 2000, 'the unmasked client to be closed');
            assert.ok(u.data.includes(Buffer.from([0x88, 2, 0x03, 0xea])), 'close 1002');
        } finally { w.close(); s.destroy(); }
    });
});

test('bus OSC: /lol/listen <filter> <password> [reply port] relays MQTT as OSC; /light 0.5 reaches a WebSocket on osc/light; unlisten', async () => {
    await withBus({ key: 'pw-farm' }, async (p, b) => {
        const listener = await udpSocket();
        const stranger = await udpSocket();
        const tdIn = await udpSocket();   // TouchDesigner/Max: send from one port, listen on another
        const m = await mqttRaw(p.mqtt);
        const w = await wsOpen(`ws://127.0.0.1:${p.ws}/?key=pw-farm`);
        try {
            stranger.send(busMod.oscEncode('/lol/listen', ['sensors/#']), p.osc, '127.0.0.1');
            stranger.send(busMod.oscEncode('/lol/listen', ['sensors/#', 'wrong']), p.osc, '127.0.0.1');
            listener.send(busMod.oscEncode('/lol/listen', ['sensors/#', 'pw-farm']), p.osc, '127.0.0.1');
            await waitFor(() => listener.got.some((x) => x.address === '/lol/listening'), 2000, 'the /lol/listening answer');
            assert.deepEqual(listener.got.shift(), { address: '/lol/listening', args: ['sensors/#'] });
            assert.equal(b.counts().osc, 1, 'no password → ignored');
            stranger.send(busMod.oscEncode('/lol/listen', ['sensors/+/light', 'pw-farm', tdIn.address().port]), p.osc, '127.0.0.1');
            await waitFor(() => tdIn.got.some((x) => x.address === '/lol/listening'), 2000, 'the answer at the reply port');
            tdIn.got.length = 0;
            assert.equal(await m.connect('m', { user: 'lol', pass: 'pw-farm' }), 0);
            m.send(mqttPubPkt('sensors/esp1/light', '42'));
            m.send(mqttPubPkt('sensors/esp1/rgb', '[1,0.5,"x",true]'));
            await waitFor(() => listener.got.length >= 2, 2000, 'two OSC packets');
            assert.deepEqual(listener.got, [
                { address: '/sensors/esp1/light', args: [42] },
                { address: '/sensors/esp1/rgb', args: [1, 0.5, 'x', true] },
            ]);
            assert.equal(stranger.got.length, 0, 'the unkeyed sender gets nothing at its own port');
            assert.deepEqual(tdIn.got, [{ address: '/sensors/esp1/light', args: [42] }], 'the reply port gets its filter only');
            // A device's OSC → osc/<address> for the WebSocket hub (and MQTT).
            w.send(JSON.stringify({ sub: 'osc/#' }));
            await wsNext(w, (x) => 'subscribed' in x);
            stranger.send(busMod.oscEncode('/light', 0.5), p.osc, '127.0.0.1');
            assert.deepEqual(await wsNext(w, (x) => 'topic' in x), { topic: 'osc/light', data: 0.5 });
            stranger.send(busMod.oscEncode('/xy', [0.25, 7]), p.osc, '127.0.0.1');
            assert.deepEqual(await wsNext(w, (x) => 'topic' in x), { topic: 'osc/xy', data: [0.25, 7] }, 'several arguments → an array');
            listener.send(busMod.oscEncode('/lol/unlisten', null), p.osc, '127.0.0.1');
            await waitFor(() => b.counts().osc === 1, 2000, 'the first unlisten');
            stranger.send(busMod.oscEncode('/lol/unlisten', [tdIn.address().port]), p.osc, '127.0.0.1');
            await waitFor(() => b.counts().osc === 0, 2000, 'the unlisten by reply port');
        } finally { listener.close(); stranger.close(); tdIn.close(); m.end(); w.close(); }
    });
    // Critic N4: a password a tool types as a NUMBER is compared as text, and never becomes the reply port.
    await withBus({ key: '4242' }, async (p, b) => {
        const numeric = await udpSocket();
        try {
            numeric.send(busMod.oscEncode('/lol/listen', ['sensors/#', 4242]), p.osc, '127.0.0.1');
            await waitFor(() => numeric.got.some((x) => x.address === '/lol/listening'), 2000, 'the answer at the SENDING port, not at port 4242');
            assert.equal(b.counts().osc, 1);
        } finally { numeric.close(); }
    });
});

test('bus WebSocket: a page from the public web is refused; a board, the Computer (null/file) and LAN pages are not (critic N3)', () => {
    for (const ok of [undefined, '', 'null', 'file://', 'http://localhost:5173', 'http://127.0.0.1:8080', 'http://192.168.1.20', 'http://10.10.16.4:3000',
        'https://studio-pc', 'http://farm.local', 'http://[::1]:9000', 'http://[fd00::5]']) assert.equal(busMod.originOk(ok), true, String(ok));
    for (const no of ['https://evil.example', 'http://8.8.8.8', 'http://172.32.0.1', 'chrome-extension://abc', 'not a url']) assert.equal(busMod.originOk(no), false, no);
});

test('bus WebSocket: the hub itself answers 403 to a public Origin, and still opens for no Origin', async () => {
    const net = require('net');
    await withBus({}, async (p) => {
        const ask = (origin) => new Promise((resolve) => {
            const s = net.connect(p.ws, '127.0.0.1', () => s.write(`GET / HTTP/1.1\r\nHost: x\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Key: dGhlIHNhbXBsZSBub25jZQ==\r\nSec-WebSocket-Version: 13\r\n${origin ? `Origin: ${origin}\r\n` : ''}\r\n`));
            let got = '';
            s.on('data', (d) => { got += d; if (got.includes('\r\n\r\n')) { s.destroy(); resolve(got.split('\r\n')[0]); } });
            s.on('error', () => resolve(got.split('\r\n')[0]));
        });
        assert.equal(await ask('https://evil.example'), 'HTTP/1.1 403 Forbidden');
        assert.equal(await ask(null), 'HTTP/1.1 101 Switching Protocols');
    });
});

test('bus: over 200 messages/s per client are dropped (said once); no payload or password ever reaches the log', async () => {
    const SECRET = 'PAYLOAD-7f3a91';
    await withBus({ key: 'pw-hidden-42' }, async (p, b, lines) => {
        const sub = await mqttRaw(p.mqtt);
        const pub = await mqttRaw(p.mqtt);
        const osc = await udpSocket();
        try {
            assert.equal(await sub.connect('s', { user: 'lol', pass: 'pw-hidden-42' }), 0);
            assert.equal(await pub.connect('p', { user: 'lol', pass: 'pw-hidden-42' }), 0);
            await sub.sub('flood/#');
            pub.send(Buffer.concat(Array.from({ length: 250 }, (_, i) => mqttPubPkt('flood/x', `${SECRET}-${i}`))));
            await waitFor(() => sub.got.filter((x) => x.type === 3).length >= 200, 3000, '200 deliveries');
            await sleep(200);
            assert.equal(sub.got.filter((x) => x.type === 3).length, 200, 'exactly the cap in one second');
            // Refusals on every door, and traffic through every door, all carrying the marker.
            const bad = await mqttRaw(p.mqtt);
            assert.equal(await bad.connect('x', { user: 'lol', pass: `${SECRET}-guess` }), 5);
            bad.end();
            await assert.rejects(wsOpen(`ws://127.0.0.1:${p.ws}/?key=${SECRET}`));
            osc.send(busMod.oscEncode('/lol/listen', [`${SECRET}/#`, `${SECRET}-pw`]), p.osc, '127.0.0.1');
            osc.send(busMod.oscEncode(`/${SECRET}`, SECRET), p.osc, '127.0.0.1');
            const w = await wsOpen(`ws://127.0.0.1:${p.ws}/?key=pw-hidden-42`);
            w.send(JSON.stringify({ pub: `t/${SECRET}`, data: SECRET }));
            w.send(`${SECRET} not json`);
            await wsNext(w, (x) => 'error' in x);
            w.close();
            await waitFor(() => lines.some((l) => l.startsWith('WebSocket: refused')) && lines.some((l) => l.startsWith('OSC: refused')), 2000, 'the refusals');
            b.setKey('pw-new-99');
            assert.equal(b.stats.dropped >= 50, true);
        } finally { sub.end(); pub.end(); osc.close(); }
        const text = lines.join('\n');
        assert.ok(/over 200 messages\/s/.test(text), 'the drop is said');
        assert.equal(text.match(/over 200 messages\/s/g).length, 1, 'said once');
        assert.ok(lines.some((l) => l.startsWith('MQTT: refused')), 'refusals are said');
        assert.ok(!text.includes(SECRET), 'no payload, topic or guessed password in the log');
        assert.ok(!text.includes('pw-hidden-42') && !text.includes('pw-new-99'), 'no farm password in the log');
    });
});

test('bus: the registry runs it as its own process; the snapshot advertises it only when up (never the password); a new password reaches it; lol down stops it', async () => {
    const net = require('net');
    const dgram = require('dgram');
    const freeTcp = async () => { const s = net.createServer(); await new Promise((r) => s.listen(0, '127.0.0.1', r)); const p = s.address().port; await new Promise((r) => s.close(r)); return p; };
    const freeUdp = async () => { const s = dgram.createSocket('udp4'); await new Promise((r) => s.bind(0, '127.0.0.1', r)); const p = s.address().port; await new Promise((r) => s.close(r)); return p; };
    const c = defaultConfig();
    c.proxy.host = '127.0.0.1';
    c.proxy.masterKey = 'pw-one';
    c.bus = { enabled: true, mqttPort: await freeTcp(), wsPort: await freeTcp(), oscPort: await freeUdp() };
    const svc = makeServices().find((s) => s.id === 'bus');
    const out = [];
    const log = { step() {}, ok() {}, warn() {}, err() {}, childPrefix: () => (d) => out.push(String(d)) };
    const res = await svc.start(c, { log });
    try {
        assert.equal(res.ok, true, res.message);
        assert.ok(svc.pid && svc.pid !== process.pid, 'its own process');
        const snap = buildSnapshot(c, { proxyUp: true, hostsUp: 1, busUp: svc.up });
        assert.deepEqual(snap.bus, {
            mqtt: `mqtt://127.0.0.1:${c.bus.mqttPort}`, ws: `ws://127.0.0.1:${c.bus.wsPort}`, osc: `udp://127.0.0.1:${c.bus.oscPort}`, auth: true,
        });
        assert.ok(!JSON.stringify(snap).includes('pw-one'), 'never the password');
        assert.equal(buildSnapshot(c, { proxyUp: true, hostsUp: 1, busUp: false }).bus, null, 'down → not advertised');
        assert.equal(buildSnapshot({ ...c, bus: { ...c.bus, enabled: false } }, { proxyUp: true, hostsUp: 1, busUp: true }).bus, null, 'off → not advertised');
        assert.equal(buildSnapshot({ ...c, proxy: { ...c.proxy, masterKey: null } }, { proxyUp: true, hostsUp: 1, busUp: true }).bus.auth, false);
        // The health tick's password hand-over: the old session ends, only the new password connects.
        const m = await mqttRaw(c.bus.mqttPort);
        assert.equal(await m.connect('m', { user: 'lol', pass: 'pw-one' }), 0);
        busMod.sendKey(svc.child, 'pw-one');
        await sleep(150);
        assert.equal(m.closed(), false, 'an unchanged password changes nothing');
        busMod.sendKey(svc.child, 'pw-two');
        await waitFor(() => m.closed(), 3000, 'the old session to end');
        for (const [pass, code] of [['pw-one', 5], ['pw-two', 0]]) {
            const t = await mqttRaw(c.bus.mqttPort);
            try { assert.equal(await t.connect('t', { user: 'lol', pass }), code, pass); } finally { t.end(); }
        }
        assert.ok(out.join('').includes('listening — MQTT'), 'its log reaches the farm log');
        assert.ok(!out.join('').includes('pw-'), 'no password in the child log');
    } finally { await svc.stop(); }
    assert.equal(await busMod.busAlive(c.bus.wsPort), false, 'stopped');
    const upSrc = fs.readFileSync(path.join(__dirname, '..', 'src', 'commands', 'up.js'), 'utf8');
    const downSrc = fs.readFileSync(path.join(__dirname, '..', 'src', 'commands', 'down.js'), 'utf8');
    assert.ok(/busPid: svcById\.bus\.pid/.test(upSrc) && /rt\.busPid/.test(downSrc), '`lol down` from another shell finds and stops it');
    assert.ok(/sendBusKey\(svcById\.bus\.child, config\.proxy\.masterKey\)/.test(upSrc), 'the health tick hands it the password');
});

// ---- an external vLLM read through its /metrics (multi-user plan Phase 2a) -----
// What a vLLM serves, in prometheus_client's text format. Names and labels from vLLM
// 0.14.0's own source (v1/metrics/loggers.py, v1/spec_decode/metrics.py, the
// CacheConfig fields cache_config_info carries) — no live server was up to capture one.
// `engines` > 1 = data parallel: one series per engine.
function vllmMetrics(o = {}) {
    const v = { running: 3, waiting: 2, kv: 0.42, queries: 10000, hits: 6000, gen: 5000, itlSum: 100, itlCount: 4000, draft: 3000, accepted: 2100, blocks: 8192, engines: 1, old: false, info: '', ...o };
    const L = (e) => `engine="${e}",model_name="assistant"`;
    const out = [
        '# HELP python_gc_objects_collected_total Objects collected during gc',
        '# TYPE python_gc_objects_collected_total counter',
        'python_gc_objects_collected_total{generation="0"} 15432.0',
        'process_resident_memory_bytes 4.21740544e+09',
    ];
    for (let e = 0; e < v.engines; e++) {
        const kv = Array.isArray(v.kv) ? v.kv[e] : v.kv;
        out.push(
            '# HELP vllm:num_requests_running Number of requests in model execution batches.',
            '# TYPE vllm:num_requests_running gauge',
            `vllm:num_requests_running{${L(e)}} ${v.running}.0`,
            `vllm:num_requests_waiting{${L(e)}} ${v.waiting}.0`,
            `vllm:${v.old ? 'gpu_cache_usage_perc' : 'kv_cache_usage_perc'}{${L(e)}} ${kv}`,
            `vllm:${v.old ? 'gpu_prefix_cache_queries' : 'prefix_cache_queries'}_total{${L(e)}} ${v.queries}.0`,
            `vllm:${v.old ? 'gpu_prefix_cache_queries' : 'prefix_cache_queries'}_created{${L(e)}} 1.7596e+09`,
            `vllm:${v.old ? 'gpu_prefix_cache_hits' : 'prefix_cache_hits'}_total{${L(e)}} ${v.hits}.0`,
            `vllm:prompt_tokens_total{${L(e)}} 12000.0`,
            `vllm:generation_tokens_total{${L(e)}} ${v.gen}.0`,
            `vllm:generation_tokens_created{${L(e)}} 1.7596e+09`,
            '# TYPE vllm:inter_token_latency_seconds histogram',
            `vllm:${v.old ? 'time_per_output_token_seconds' : 'inter_token_latency_seconds'}_bucket{${L(e)},le="0.025"} 3900.0`,
            `vllm:${v.old ? 'time_per_output_token_seconds' : 'inter_token_latency_seconds'}_bucket{${L(e)},le="+Inf"} ${v.itlCount}.0`,
            `vllm:${v.old ? 'time_per_output_token_seconds' : 'inter_token_latency_seconds'}_count{${L(e)}} ${v.itlCount}.0`,
            `vllm:${v.old ? 'time_per_output_token_seconds' : 'inter_token_latency_seconds'}_sum{${L(e)}} ${v.itlSum}`,
            `vllm:time_to_first_token_seconds_count{${L(e)}} 40.0`,
        );
        if (v.draft != null) {
            out.push(
                `vllm:spec_decode_num_drafts_total{${L(e)}} 1000.0`,
                `vllm:spec_decode_num_draft_tokens_total{${L(e)}} ${v.draft}.0`,
                `vllm:spec_decode_num_accepted_tokens_total{${L(e)}} ${v.accepted}.0`,
                `vllm:spec_decode_num_accepted_tokens_per_pos_total{${L(e)},position="0"} 900.0`,
            );
        }
        out.push(
            '# HELP vllm:cache_config_info Information of the LLMEngine CacheConfig',
            '# TYPE vllm:cache_config_info gauge',
            `vllm:cache_config_info{block_size="16",cache_dtype="fp8",calculate_kv_scales="False",cpu_offload_gb="0",enable_prefix_caching="True",engine="${e}",gpu_memory_utilization="0.9",is_attention_free="False",kv_cache_memory_bytes="None",mamba_block_size="None",num_cpu_blocks="None",num_gpu_blocks="${v.blocks}",num_gpu_blocks_override="None",prefix_caching_hash_algo="sha256",sliding_window="None",swap_space="4"${v.info}} 1.0`,
        );
    }
    return out.join('\n') + '\n';
}

test('vLLM /metrics: the names vLLM itself uses → load, KV, cache hits, per-person + total tok/s, draft acceptance, pool', () => {
    const s0 = perfMod.vllmSample(perfMod.parsePrometheus(vllmMetrics()), 0);
    assert.equal(s0.busy, 3);
    assert.equal(s0.queued, 2);
    assert.equal(s0.kvUsed, 0.42);
    assert.equal(s0.poolTokens, 8192 * 16, 'num_gpu_blocks × block_size');
    // 10 s later: 1000 more tokens, of which streams spent 20 s decoding (several at once).
    const s1 = perfMod.vllmSample(perfMod.parsePrometheus(vllmMetrics({ gen: 6000, itlSum: 120, queries: 12000, hits: 7500, draft: 4000, accepted: 2800 })), 10000);
    const r = perfMod.sampleRates(s0, s1);
    assert.equal(r.genTokSec, 50, 'per person while generating: tokens / decode seconds, not wall clock');
    assert.equal(r.throughputTokSec, 100, 'everyone together: tokens / wall clock');
    assert.equal(r.cacheHitRatio, 0.75, 'prefix-cache hits / queries over the window');
    assert.equal(r.draftAcceptRatio, 0.7, 'accepted / drafted tokens');
    assert.equal(r.promptTokSec, null, 'vLLM has no prefill-seconds counter — no reading speed rather than a wrong one');
    assert.equal(perfMod.sampleRates(s1, perfMod.vllmSample(perfMod.parsePrometheus(vllmMetrics({ gen: 10 })), 20000)).reset, true, 'a restarted vLLM resets its counters');
    assert.equal(perfMod.sampleRates(s0, perfMod.vllmSample(perfMod.parsePrometheus(vllmMetrics({ draft: null })), 10000)).draftAcceptRatio, null, 'no drafter → no acceptance');
    // vLLM < 0.9 names (gpu_cache_usage_perc, gpu_prefix_cache_*, time_per_output_token_seconds).
    const o0 = perfMod.vllmSample(perfMod.parsePrometheus(vllmMetrics({ old: true })), 0);
    const o1 = perfMod.vllmSample(perfMod.parsePrometheus(vllmMetrics({ old: true, gen: 6000, itlSum: 120, queries: 12000, hits: 7500 })), 10000);
    assert.equal(o0.kvUsed, 0.42);
    assert.deepEqual([perfMod.sampleRates(o0, o1).genTokSec, perfMod.sampleRates(o0, o1).cacheHitRatio], [50, 0.75]);
    // Data parallel: counts add up, the fullest engine's KV is the one that preempts, pools add up.
    const dp = perfMod.vllmSample(perfMod.parsePrometheus(vllmMetrics({ engines: 2, kv: [0.2, 0.9] })), 0);
    assert.deepEqual([dp.busy, dp.queued, dp.kvUsed, dp.poolTokens], [6, 4, 0.9, 2 * 8192 * 16]);
    // vLLM >= 0.25 says its group-aware pool itself (blocks × block_size over-counts a hybrid model).
    assert.equal(perfMod.vllmSample(perfMod.parsePrometheus(vllmMetrics({ info: ',kv_cache_size_tokens="60000",kv_cache_max_concurrency="1.83"' })), 0).poolTokens, 60000);
    assert.equal(perfMod.vllmSample(perfMod.parsePrometheus(vllmMetrics({ blocks: 'None' })), 0).poolTokens, null, 'an unsized pool is unknown, not 0');
    // Not a vLLM → null, so the caller keeps today's behaviour.
    assert.equal(perfMod.vllmSample(perfMod.parsePrometheus('llamacpp:requests_processing 1\nllamacpp:tokens_predicted_total 5\n'), 0), null);
    assert.equal(perfMod.vllmSample(perfMod.parsePrometheus('<html>{{ not metrics\u0000'), 0), null);
    assert.equal(perfMod.vllmSample(null, 0), null);
    assert.equal(perfMod.metricsUrlFor('http://10.0.0.5:8000/v1'), 'http://10.0.0.5:8000/metrics');
    assert.equal(perfMod.metricsUrlFor('http://10.0.0.5:8000/v1/'), 'http://10.0.0.5:8000/metrics');
    assert.equal(perfMod.metricsUrlFor('https://gpu.lan/vllm/v1'), 'https://gpu.lan/vllm/metrics');
    // The declared seats × window against the pool.
    const w = perfMod.poolShortfall(8, 32768, 131072);
    assert.equal(w, 'The server holds context memory for 4 people at 32k, fewer than the 8 this farm lets in at once: past 4, people wait.');
    assert.equal(perfMod.poolShortfall(4, 32768, 131072), null, 'an exact fit is a fit');
    assert.ok(/not even one person's whole conversation fits/.test(perfMod.poolShortfall(1, 32768, 16000)));
    assert.equal(perfMod.poolShortfall(8, 32768, null), null, 'unknown pool → no warning');
    // The vLLM the farm runs: the panel's own controls are the fix (§3.9); no config key in either wording (D10).
    const v = perfMod.poolShortfall(48, 65536, 655360, 'vllm');
    assert.equal(v, 'The memory for conversations holds 10 people at 64k, fewer than the 48 this farm lets in at once: past 10, people wait. Lower People at once or Context per person, or give vLLM more GPU memory for conversations.');
    for (const s of [w, v, perfMod.poolShortfall(3, 40000, 50000)]) assert.ok(!/external\.|\.parallel|contextLength|lol\.config/.test(s), s);
});

test('external vLLM, end to end: a fake /metrics feeds capacity.busy/queued, the card and its pool warning; seats unchanged (plan Phase 2a)', async () => {
    const http = require('http');
    const { makePerfSampler } = require('../src/commands/up');
    let body = vllmMetrics();
    let status = 200;
    const auths = [];
    const fake = http.createServer((req, res) => {
        auths.push(req.headers.authorization || null);
        if (req.url !== '/metrics') { res.writeHead(404); return res.end(); }
        res.writeHead(status, { 'content-type': 'text/plain; version=0.0.4' });
        res.end(body);
    });
    await new Promise((r) => fake.listen(0, '127.0.0.1', r));
    const realNow = Date.now;
    let t = 1000;
    Date.now = () => t;
    try {
        const c = defaultConfig();
        Object.assign(c.external, { enabled: true, baseUrl: `http://127.0.0.1:${fake.address().port}/v1`, parallel: 8, contextLength: 32768, apiKey: 'k-ext', label: 'Qwen3.6 (vLLM)' });
        c.llamacpp.enabled = false;
        const health = { engineUp: true, perf: null };
        const sampler = makePerfSampler(c, health, () => false);
        health.perf = await sampler.sample();
        assert.equal(health.perf.engine, 'vllm');
        assert.equal(auths[0], 'Bearer k-ext', 'the external bearer rides along');
        t = 11000;
        body = vllmMetrics({ gen: 6000, itlSum: 120, queries: 12000, hits: 7500, draft: 4000, accepted: 2800 });
        health.perf = await sampler.sample();
        const p = health.perf;
        assert.deepEqual(
            [p.busySlots, p.totalSlots, p.queued, p.kvUsed, p.lastGenTokSec, p.lastThroughputTokSec, p.lastCacheHitRatio, p.lastDraftAcceptRatio, p.kvPoolTokens, p.lastActiveTs],
            [3, 8, 2, 0.42, 50, 100, 0.75, 0.7, 131072, 11000]);
        // The snapshot: live load for clients, the seats still the declaration (owner 2026-09-07a).
        const snap = buildSnapshot(c, health);
        assert.deepEqual([snap.capacity.busy, snap.capacity.queued, snap.capacity.slots], [3, 2, 8]);
        assert.equal(snap.backend.slotsVerified, false, 'metrics can show a declaration does not fit, never that it does');
        assert.equal(snap.backend.contextPerSlot, 32768, 'the window is not re-derived from the pool');
        // The card: a vLLM's numbers, its pool warning, and none of llama.cpp's VRAM warnings
        // (a vLLM fills VRAM on purpose).
        const render = loadPanel();
        const ext = { engine: 'external', alias: 'assistant', model: 'Qwen3.6 (vLLM)', baseUrl: c.external.baseUrl, contextLength: 32768, contextPerSlot: 32768, contextAuto: false, slots: 8, slotsVerified: false };
        const cap = { slots: 8, clients: 0, seats: [], seatIdleSec: 900, slotsVerified: false, unmanagedHosts: [], ollamaEnvAdvice: null };
        const gpu = { vramUsedGb: 94, vramTotalGb: 96, gpuUtil: 2 };
        const html = render(adminState({
            backend: ext, capacity: cap, perf: p, perfHistory: sampler.history, models: [],
            health: { hostsUp: 1, hostsTotal: 1, proxyUp: true, gpu, host: null },
            poolWarning: perfMod.poolShortfall(c.external.parallel, c.external.contextLength, p.kvPoolTokens),
        }));
        for (const needle of ['<h2>Performance</h2>', '50 <small>tok/s while generating', 'Generating now <b>3</b> requests', 'Waiting <b>2</b>',
            'Context memory used <b>42%</b>', 'Context memory <b>131,072 tokens</b>', 'All together <b>100 tok/s</b>',
            'Context cache hits <b>75%</b>', 'Draft tokens accepted <b>70%</b>', 'holds context memory for 4 people at 32k']) {
            assert.ok(html.includes(needle) || html.includes(needle.replace('&#39;', "'")), `card lost: ${needle}`);
        }
        assert.ok(!html.includes('nearly full while idle'), 'no llama.cpp VRAM warning on a vLLM');
        assert.ok(!html.includes('Capacity is unverified'), 'the Ollama env advice never shows for an external server');
        assert.ok(/poolWarning: \['external', 'vllm'\]\.includes\(engineOf\(config\)\)/.test(fs.readFileSync(path.join(__dirname, '..', 'src', 'commands', 'up.js'), 'utf8')), 'the admin state carries the warning, for an external server and the farm\'s vLLM');

        // Graceful degradation — exactly today's external behaviour: perf null, no card,
        // capacity.busy/queued null.
        const fresh = async (h = { engineUp: true, perf: null }) => makePerfSampler(c, h, () => false).sample();
        body = 'llamacpp:requests_processing 1\n';
        assert.equal(await fresh(), null, 'answers, but not a vLLM');
        body = '<html>{{ not metrics\u0000';
        assert.equal(await fresh(), null, 'malformed');
        status = 404;
        assert.equal(await fresh(), null, 'no /metrics');
        assert.equal(await fresh({ engineUp: false, perf: null }), null, 'a server that stopped answering is not read');
        const none = buildSnapshot(c, { engineUp: true, perf: null });
        assert.deepEqual([none.capacity.busy, none.capacity.queued, none.perf], [null, null, null]);
        assert.ok(!render(adminState({ backend: ext, capacity: cap, perf: null })).includes('<h2>Performance</h2>'), 'no card until it proves to be a vLLM');
        // One failed scrape keeps the last numbers (as on llama.cpp); a non-vLLM answer drops them.
        status = 200; body = vllmMetrics();
        const h2 = { engineUp: true, perf: null };
        const s2 = makePerfSampler(c, h2, () => false);
        h2.perf = await s2.sample();
        status = 500;
        assert.equal(await s2.sample(), h2.perf, 'a failed scrape must not blank the panel');
        status = 200; body = 'sglang:num_running_reqs 1\n';
        assert.equal(await s2.sample(), null);
        // llama.cpp through the same sampler keeps exactly its old perf shape (so its card is unchanged).
        const lc = defaultConfig();
        Object.assign(lc.llamacpp, { enabled: true, port: fake.address().port, parallel: 2 });
        body = 'llamacpp:tokens_predicted_total 10\nllamacpp:tokens_predicted_seconds_total 1\nllamacpp:requests_processing 1\nllamacpp:requests_deferred 0\n';
        const lp = await makePerfSampler(lc, { perf: null }, () => true).sample();
        assert.deepEqual(Object.keys(lp), ['engine', 'genTokSec', 'lastGenTokSec', 'lastPromptTokSec', 'lastCacheHitRatio', 'lastActiveTs', 'busySlots', 'totalSlots', 'queued', 'kvUsed']);
        assert.deepEqual([lp.engine, lp.busySlots, lp.totalSlots], ['llama.cpp', 1, 2]);
    } finally {
        Date.now = realNow;
        fake.close();
    }
});

test('capacity.mine: unicast /lol/self says whether the CALLER holds a seat; the beacon never carries it', async () => {
    const { DiscoveryBeacon } = require('../src/beacon');
    const c = defaultConfig();
    const seats = seatsMod.createSeats({ capacity: () => 2, idleReleaseSec: () => 900 });
    const health = { proxyUp: true, getSeats: () => seats.view() };
    const getSnapshot = (callerIp) => buildSnapshot(c, health, callerIp);   // up.js's shape
    const server = startSelfServer({ httpPort: 0, getSnapshot, host: '127.0.0.1' });
    await new Promise((r) => { if (server.listening) r(); else server.once('listening', r); });
    const self = async () => (await (await fetch(`http://127.0.0.1:${server.address().port}/lol/self`)).json()).capacity;
    try {
        assert.equal((await self()).mine, false, 'no seat yet');
        seats.admit('10.0.0.9');
        assert.equal((await self()).mine, false, "someone else's seat is not mine");
        seats.admit('::ffff:127.0.0.1');   // the gate sees a v4-mapped address: normalized like seats.js
        const cap = await self();
        assert.equal(cap.mine, true);
        assert.equal(cap.seatsUsed, 2);
        // The beacon builds the same snapshot with no caller: never `mine`.
        const sent = [];
        const b = new DiscoveryBeacon({ group: '239.255.43.10', port: 41998, intervalSec: 5, getSnapshot });
        b.socket = { send: (buf) => sent.push(JSON.parse(buf.toString())) };
        b._send();
        assert.ok(sent.length >= 1);
        assert.ok(sent.every((s) => !('mine' in s.capacity) && s.capacity.seatsUsed === 2), 'per-caller field kept out of the broadcast');
        assert.equal(buildSnapshot(c, {}, '127.0.0.1').capacity.mine, false, 'gate off → nobody holds a seat');
    } finally {
        server.close();
    }
});

// ---- the snapshot contract (multi-user plan 4.4) ---------------------------
// contract/snapshot.schema.json describes the beacon and GET /lol/self. No JSON Schema validator is
// a farm dependency, so this is the smallest one for the subset the schema uses: type, enum,
// required, properties, additionalProperties, items and a local $ref. Returns the problems found.
function schemaErrors(schema, value, root = schema, at = '$') {
    if (schema.$ref) return schemaErrors(root.$defs[schema.$ref.split('/').pop()], value, root, at);
    const kind = value === null ? 'null' : Array.isArray(value) ? 'array' : Number.isInteger(value) ? 'integer' : typeof value;
    const types = [].concat(schema.type || []);
    if (types.length && !types.includes(kind) && !(kind === 'integer' && types.includes('number'))) return [`${at}: ${kind}, expected ${types.join(' or ')}`];
    if (schema.enum && !schema.enum.includes(value)) return [`${at}: ${JSON.stringify(value)} is not one of ${schema.enum.join(', ')}`];
    const errs = [];
    if (kind === 'array' && schema.items) value.forEach((v, i) => errs.push(...schemaErrors(schema.items, v, root, `${at}[${i}]`)));
    if (kind === 'object') {
        for (const k of schema.required || []) if (!(k in value)) errs.push(`${at}.${k}: missing`);
        for (const [k, v] of Object.entries(value)) {
            const sub = Object.hasOwn(schema.properties || {}, k) ? schema.properties[k] : schema.additionalProperties;
            if (sub === false) errs.push(`${at}.${k}: not in the schema`);
            else if (sub && sub !== true) errs.push(...schemaErrors(sub, v, root, `${at}.${k}`));
        }
    }
    return errs;
}
const SNAPSHOT_SCHEMA = require('../contract/snapshot.schema.json');
const contractExamples = require('../contract/examples');

test('contract: every engine\'s snapshot, and what farm-v0.0.41 sent, match contract/snapshot.schema.json', () => {
    const all = contractExamples();
    // "not in the schema": a new field goes into contract/snapshot.schema.json, optional, with who reads it.
    for (const { label, snap } of all) {
        const errs = schemaErrors(SNAPSHOT_SCHEMA, snap);
        assert.deepEqual(errs, [], `${label}: ${errs.join('; ')}`);
    }
    // The examples cover what they claim: each engine, a password, a coordinator, GET /lol/self and the beacon.
    assert.deepEqual([...new Set(all.map((e) => e.snap.backend.engine))].sort(), ['external', 'llama.cpp', 'ollama', 'vllm']);
    assert.ok(all.some((e) => e.snap.requiresKey) && all.some((e) => e.snap.coordinator));
    assert.ok(all.some((e) => e.snap.capacity.mine === true) && all.some((e) => !('mine' in e.snap.capacity)));
    assert.ok(all.some((e) => e.snap.version === '0.0.41'));
    // A field made required that an old farm does not send would cut every client off from that farm.
    // farm-v0.0.41 passing above reaches back to that release only; these are the top-level keys the
    // first one sent (git show farm-v0.0.1:farm/src/snapshot.js), frozen.
    const FARM_V0_0_1_KEYS = ['v', 'id', 'name', 'proxyPort', 'httpPort', 'ips', 'endpoint', 'openaiBaseUrl', 'requiresKey', 'models',
        'healthy', 'version', 'coordinator', 'searxngUrl', 'ttsUrl', 'ttsVoice', 'ttsModel', 'extract', 'plugins',
        'recommendedClientPlugins', 'deployments', 'health', 'host', 'usage', 'ts'];
    assert.deepEqual(SNAPSHOT_SCHEMA.required.filter((k) => !FARM_V0_0_1_KEYS.includes(k)), [], 'required, but farm-v0.0.1 does not send it');
});

test('contract: a field the schema does not declare fails, so a new one is added on purpose', () => {
    const snap = require('../contract/snapshot.farm-v0.0.41.json');   // frozen, so only the checker is under test
    assert.deepEqual(schemaErrors(SNAPSHOT_SCHEMA, { ...snap, contractVersion: 2 }), ['$.contractVersion: not in the schema']);
    assert.deepEqual(schemaErrors(SNAPSHOT_SCHEMA, { ...snap, capacity: { ...snap.capacity, metrics: {} } }), ['$.capacity.metrics: not in the schema']);
    const { name, ...nameless } = snap;
    assert.deepEqual(schemaErrors(SNAPSHOT_SCHEMA, nameless), ['$.name: missing']);
    assert.deepEqual(schemaErrors(SNAPSHOT_SCHEMA, { ...snap, capacity: { ...snap.capacity, slots: '2' } }), ['$.capacity.slots: string, expected integer']);
    assert.deepEqual(schemaErrors(SNAPSHOT_SCHEMA, { ...snap, backend: { ...snap.backend, engine: 'sglang' } }), ['$.backend.engine: "sglang" is not one of ollama, llama.cpp, vllm, external']);
    assert.deepEqual(schemaErrors(SNAPSHOT_SCHEMA, { ...snap, extract: { key: null } }), ['$.extract.url: missing'], 'through the $ref');
    assert.deepEqual(schemaErrors(SNAPSHOT_SCHEMA, { ...snap, models: [{ id: 'a' }, { default: true }] }), ['$.models[1].id: missing']);
    // Every property says who reads it (the schema is the one place a reader looks that up).
    const undescribed = [];
    const walk = (s, at) => {
        for (const [k, p] of Object.entries(s.properties || {})) { if (!p.description) undescribed.push(`${at}.${k}`); walk(p, `${at}.${k}`); }
        if (s.items) walk(s.items, `${at}[]`);
        if (s.additionalProperties && typeof s.additionalProperties === 'object') walk(s.additionalProperties, `${at}.*`);
    };
    walk(SNAPSHOT_SCHEMA, '$');
    for (const [k, d] of Object.entries(SNAPSHOT_SCHEMA.$defs)) walk(d, `$defs.${k}`);
    assert.deepEqual(undescribed, []);
});

// ---- the panel's slots-vs-context line (plan §13b) ----------------------------
test('panel: the context it says each person gets is what the farm advertises, per engine', () => {
    const html = fs.readFileSync(path.join(__dirname, '..', 'src', 'admin', 'index.html'), 'utf8');
    const start = html.indexOf('function perPerson');
    const end = html.indexOf('const CLIENT');
    assert.ok(start > 0 && end > start, 'panel source moved — update the extraction anchors');
    const ctx = {};
    new Function('ctx', html.slice(start, end) + '; ctx.out = perPerson;')(ctx);
    const perPerson = ctx.out;
    const engines = [
        ['ollama', (c, n, w) => { c.llamacpp.enabled = false; c.ollama.numParallel = n; c.ollama.contextLength = w; }],
        ['llama.cpp', (c, n, w) => { c.llamacpp.enabled = true; c.llamacpp.parallel = n; c.llamacpp.contextLength = w; }],
        ['llama.cpp', (c, n, w) => { c.llamacpp.enabled = true; c.llamacpp.kvUnified = false; c.llamacpp.parallel = n; c.llamacpp.contextLength = w; }],
        ['external', (c, n, w) => { c.external.enabled = true; c.external.parallel = n; c.external.contextLength = w; }],
    ];
    for (const [engine, set] of engines) {
        for (const n of [1, 2, 3, 4, 6, 8, 48]) {
            for (const w of [8192, 16384, 65536, 100000, 262144]) {
                const c = defaultConfig();
                set(c, n, w);
                const be = backendInfo(c, { hostsUp: 2 });
                assert.equal(be.engine, engine);
                assert.equal(perPerson(engine, w, n), be.contextPerSlot, `${engine} ${w} tokens, ${n} at once`);
            }
        }
    }
});

test('panel: the slots-vs-context line says what an edit does before Apply (plan §13b)', () => {
    const render = loadPanel();
    const lcState = (over = {}) => adminState({
        backend: { engine: 'llama.cpp', alias: 'assistant', model: 'q.gguf', contextLength: 65536, contextPerSlot: 32768, contextAuto: false, kvUnified: true, slots: 2, slotsVerified: true },
        llamacpp: { enabled: true, running: true, alias: 'assistant', library: [], contextLength: 65536, contextResolved: 65536, parallel: 2 },
        capacity: { slots: 2, clients: 0, seats: [], seatIdleSec: 900, slotsVerified: true, unmanagedHosts: [], ollamaEnvAdvice: null },
        ...over,
    });
    const edit = (slots, ctx) => {
        render.el('#slots-sel').value = String(slots);
        render.el('#ctx-sel').value = String(ctx);
        render.el('#ctx-sel').onchange();
        return render.el('#trade').innerHTML;
    };
    // As configured: llama.cpp, 64k shared by 2 → at least 32k each, whole documents, nothing to warn of.
    const now = render(lcState());
    assert.ok(engSection(now, 'llamacpp').includes('id="trade"'), 'the line sits in the section of the engine that serves');
    assert.ok(now.includes('Each person gets at least <b>32k</b> of context: 64k shared by 2'), now);
    assert.ok(now.includes('reads attached documents whole') && !now.includes('restarts once'));
    assert.ok(!now.includes('guaranteed with'), 'the Context window row no longer restates the sum the line makes');
    // 4 at once → 16k each: excerpts, every Open WebUI restarts, the agent's Keep going shrinks.
    const four = edit(4, 65536);
    assert.ok(four.includes('After Apply, each person gets at least <b>16k</b>'), four);
    assert.ok(four.includes('the 8 most relevant passages') && four.includes('that needs 24k each'));
    assert.ok(four.includes('class="warnline">Every connected Open WebUI restarts once'));
    assert.ok(four.includes('(clients newer than v0.2.7), Keep going until done writes replies of up to 8k, not 16k'), 'studio.ts agentMaxTokens(…, 16384, true) = 8192');
    // v0.2.7 asks 16k on any window: 16k + 4k of headroom leave dsh no trigger at 20k or less.
    assert.ok(four.includes('v0.2.7 and older still ask for 16k replies under Keep going, and at 20k each or less that leaves no room to summarise.'), four);
    // 8 at once on 64k → 8k each: a plain reply and 4k of headroom leave no room to summarise, on any client.
    const eight = edit(8, 65536);
    assert.ok(eight.includes('no room to summarise its history (a reply, 8k for most models, and 4k kept free fill the window)') && !eight.includes('v0.2.7'), eight);
    // 6 at once on 80k → 13653 each: Keep going falls back to plain replies, 1365 left before summarising.
    const six = edit(6, 81920);
    assert.ok(six.includes('<b>13653</b>') && six.includes('writes plain replies') && six.includes('leave 1365 for the conversation'), six);
    assert.ok(six.includes('v0.2.7 and older still ask for 16k'));
    // Back to 2 at once: no edit, no warning.
    assert.ok(!edit(2, 65536).includes('warnline') && edit(2, 65536).startsWith('<div class="hint">Each person'));
    // The hard split says so; 24k each sits on the client's line and keeps whole documents.
    const split = render(lcState({ backend: { ...lcState().backend, kvUnified: false } }));
    assert.ok(split.includes('<b>32k</b> of context: 64k split across 2'));
    const at24 = edit(4, 98304);
    assert.ok(at24.includes('<b>24k</b>') && at24.includes('reads attached documents whole') && !at24.includes('restarts once'));
    assert.ok(at24.includes('up to 14k, not 16k'), 'agentMaxTokens(…, 24576, true) = 14336');
    assert.ok(!at24.includes('v0.2.7 and older'), 'above 20k each a v0.2.7 client still summarises');
    // A 1M-native model at 1 slot: the option is offered, and the agent plans for 256k of it.
    const big = render(lcState({ fit: { nativeMax: 1048576, maxContext: 1048576, vramGb: 96, needGb: 40 } }));
    assert.ok(big.includes('<option value="1048576"'), 'the model\'s own max is on the menu');
    const oneM = edit(1, 1048576);
    assert.ok(oneM.includes('<b>1M</b> of context') && oneM.includes('(clients newer than v0.2.7) uses 256k of it at most'), oneM);
    // llama.cpp Automatic: slots do not enter it, the restart measures the GPU again.
    render(lcState({ llamacpp: { ...lcState().llamacpp, contextLength: 'auto', contextResolved: 131072 } }));
    const auto = edit(4, 'auto');
    assert.ok(auto.includes('at least <b>32k</b>') && auto.includes('can come out a little different'), auto);
    // A pinned window switched to Automatic with no fit (weights not on disk): no number is invented.
    render(lcState());
    const lcPending = edit(2, 'auto');
    assert.ok(lcPending.includes('not known yet') && lcPending.includes('sized at the restart'), lcPending);

    // Ollama: every request gets the whole window, whatever the slots.
    const ol = render(adminState());
    assert.ok(ol.includes('Each person gets <b>32k</b> of context: Ollama gives every request the whole window.'));
    assert.ok(!ol.includes('every request gets the full window'), 'the Ollama row no longer restates what the line says');
    // One Apply that changes the slots and measures Automatic files the verdict under the count the daemon RUNS
    // (ensureOllama reports it), so the restart re-measures for the new count instead of reusing it (up.js).
    const upSrc = fs.readFileSync(path.join(__dirname, '..', 'src', 'commands', 'up.js'), 'utf8');
    assert.ok(/const cacheKey = `[^`]*\|\$\{oll\.numParallel\}\|/.test(upSrc), 'the Ollama context cache key uses the running count');
    assert.ok(upSrc.includes('numParallel: config.ollama.numParallel };'), 'ensureOllama reports the count it started the daemon with');
    // Ollama holds people × window: more people at once can shrink Automatic, fewer can grow it.
    assert.ok(edit(4, 'auto').includes('sized again for 4 at once when the farm restarts, and can come out smaller'));
    assert.ok(edit(1, 'auto').includes('sized again for 1 at once when the farm restarts, and can come out larger'));
    // A pinned window switched to Automatic: measured on Apply — no number is invented.
    render(adminState({ ollama: { ...adminState().ollama, contextLength: 16384, contextResolved: 16384 } }));
    const pending = edit(2, 'auto');
    assert.ok(pending.includes('not known yet') && pending.includes('measured when you apply') && !pending.includes('<b>16k</b> of context'), pending);
    assert.ok(!pending.includes('sized again'));
    // With new slots in the same Apply, the measurement is the running daemon's (up.js keys it so)
    // and the restart sizes the new number.
    assert.ok(edit(4, 'auto').includes('measured when you apply, by loading the model a few times, and sized again for 4 at once when the farm restarts.'));

    // An external server: nothing to edit; the declared values, the same consequences.
    const ext = render(adminState({
        backend: { engine: 'external', alias: 'assistant', model: 'qwen3.6', baseUrl: 'http://127.0.0.1:8100/v1', contextLength: 65536, contextPerSlot: 65536, contextAuto: false, slots: 48, slotsVerified: false },
        capacity: { slots: 48, clients: 0, seats: [], seatIdleSec: 900, slotsVerified: false, unmanagedHosts: [], ollamaEnvAdvice: null },
    }));
    assert.ok(ext.includes('Each person gets <b>64k</b> of context, as that server was set up.'), 'plain words, no config key (D10)');
    assert.ok(ext.includes('reads attached documents whole') && !ext.includes('Keep going until done'));
});

test('panel: the client rules the line quotes are the shell\'s', () => {
    const shell = path.join(__dirname, '..', '..', 'shell');
    if (!fs.existsSync(shell)) return 'skip';   // a farm-only copy (the Farm app ships farm/ alone)
    const read = (...p) => fs.readFileSync(path.join(shell, ...p), 'utf8');
    const bridge = read('src', 'main', 'configBridge.ts');
    const studio = read('src', 'main', 'studio.ts');
    const models = read('renderer', 'chat', 'projects', 'models.mjs');
    const num = (src, rx) => { const m = rx.exec(src); assert.ok(m, `${rx} not found in the shell — re-check the panel's CLIENT`); return Number(m[1]); };
    const want = {
        fullDocs: num(bridge, /FULL_CONTEXT_MIN_CTX = (\d+)/),
        topK: num(bridge, /RAG_TOP_K: '(\d+)'/),
        agentMax: num(studio, /Math\.min\((\d+), Math\.max\(1024, Math\.floor\(n\)\)\)/),
        goalReply: num(studio, /GOAL_MAX_TOKENS = (\d+)/),
        headroom: num(read('src', 'main', 'agentMemory.ts'), /COMPACT_HEADROOM = (\d+)/),
        plainReply: num(models, /\{ edits: 'unknown', maxTokens: (\d+), measured: '' \}/),
    };
    const html = fs.readFileSync(path.join(__dirname, '..', 'src', 'admin', 'index.html'), 'utf8');
    const m = /const CLIENT = (\{[^}]*\});/.exec(html);
    assert.ok(m, 'the panel\'s CLIENT moved');
    assert.deepEqual(new Function(`return ${m[1]};`)(), want);
    // The shapes the line restates: the clients' gate, and Keep going's 3/4-of-the-window replies.
    assert.ok(bridge.includes('input.contextPerSlot == null || input.contextPerSlot >= FULL_CONTEXT_MIN_CTX'));
    assert.ok(studio.includes('Math.min(GOAL_MAX_TOKENS, Math.floor(window * 3 / 4) - COMPACT_HEADROOM)'));
});

test('seat gate: its own 401, 429 and 502 are readable from another origin, and the 429 says honestly when a seat can free', async () => {
    const http = require('http');
    // A port nothing listens on: what the gate lets through gets the gate's own 502.
    const dead = http.createServer();
    await new Promise((r) => dead.listen(0, '127.0.0.1', r));
    const deadPort = dead.address().port;
    await new Promise((r) => dead.close(r));
    let retrySec = null;
    const seats = { admit: () => ({ ok: false, cap: 50, used: 50, retrySec }), release: () => {}, view: () => [] };
    const gate = await seatsMod.startSeatGate({ host: '127.0.0.1', port: 0, upstreamPort: deadPort, seats, idleReleaseSec: () => 600, password: () => 'pw' });
    const ask = (method, p, headers = {}) => new Promise((resolve, reject) => {
        const req = http.request({ host: '127.0.0.1', port: gate.address().port, method, path: p, headers: { 'content-type': 'application/json', origin: 'http://127.0.0.1:5555', ...headers } }, (res) => {
            let buf = '';
            res.on('data', (c) => { buf += c; });
            res.on('end', () => resolve({ status: res.statusCode, headers: res.headers, body: buf }));
        });
        req.on('error', reject);
        req.end(method === 'POST' ? '{"messages":[]}' : undefined);
    });
    try {
        const wrongKey = await ask('POST', '/v1/chat/completions', { authorization: 'Bearer nope' });
        const full = await ask('POST', '/v1/chat/completions', { authorization: 'Bearer pw' });
        const down = await ask('GET', '/v1/models', { authorization: 'Bearer pw' });   // let through (the password is checked on it since 2026-12-05)
        assert.deepEqual([wrongKey.status, full.status, down.status], [401, 429, 502]);
        // An agent page (the Preview, another origin) read only "Failed to fetch" without these.
        for (const r of [wrongKey, full, down]) {
            assert.equal(r.headers['access-control-allow-origin'], '*', `${r.status}: LiteLLM's own answers carry the same`);
            assert.equal(r.headers['access-control-expose-headers'], 'Retry-After', `${r.status}: the page may read Retry-After`);
        }
        // Every seat generating: none can free sooner than the idle window after its holder's last reply.
        assert.equal(full.headers['retry-after'], '600', 'the idle window, not a 30 s poll');
        assert.equal(JSON.parse(full.body).error.message, 'All 50 seats on this server are in use. Every one is generating right now, and a seat frees about 10 min after its holder\'s last reply: try again later. Whoever runs the farm can free idle seats sooner.');
        // An idle seat: when it frees, if its holder stays quiet. Nobody "in a moment", nobody asked to give a seat back.
        retrySec = 40;
        const idle = await ask('POST', '/v1/chat/completions', { authorization: 'Bearer pw' });
        assert.equal(idle.headers['retry-after'], '40');
        assert.equal(JSON.parse(idle.body).error.message, 'All 50 seats on this server are in use. The next one frees in about 40 s if its holder stays quiet: try again then. Whoever runs the farm can free idle seats sooner.');
    } finally {
        gate.close();
    }
});

// ---- the reply limit (proxy.maxReplyTokens) ------------------------------------
test('reply limit: a request naming no max_tokens gets 32768 on Ollama and llama.cpp, vLLM gets it from serve.sh', () => {
    const c = defaultConfig();
    assert.equal(c.proxy.maxReplyTokens, 32768);
    c.llamacpp.enabled = false;
    c.ollama.hosts = ['http://a:11434', 'http://b:11434'];
    // Every Ollama host carries it as a default (the request's own max_tokens wins: test/litellm-cancel.js);
    // a coordinator peer does not: its own farm sets its own.
    const doc = buildLitellmConfig(c, [{ openaiBaseUrl: 'http://peer:4000/v1', models: [] }]);
    assert.deepEqual(doc.model_list.map((d) => d.litellm_params.max_tokens), [32768, 32768, undefined]);
    c.llamacpp.enabled = true;
    assert.equal(buildLitellmConfig(c).model_list[0].litellm_params.max_tokens, 32768);
    // vLLM refuses a prompt plus max_tokens past its window, so the external server gets none from LiteLLM…
    c.external.enabled = true;
    assert.ok(!('max_tokens' in buildLitellmConfig(c).model_list[0].litellm_params));
    // (Qwen3.6's presence_penalty rides the same way, only when the operator declares it.)
    assert.ok(!('presence_penalty' in buildLitellmConfig(c).model_list[0].litellm_params));
    c.external.presencePenalty = 1.5;
    assert.equal(buildLitellmConfig(c).model_list[0].litellm_params.presence_penalty, 1.5);
    // … and serve.sh gives vLLM the same number as its own default (it cannot read lol.config.json).
    const serve = fs.readFileSync(path.join(__dirname, '..', 'vllm', 'serve.sh'), 'utf8');
    assert.ok(serve.includes(`--override-generation-config '{"max_new_tokens": ${c.proxy.maxReplyTokens}}'`));
    c.external.enabled = false;
    c.proxy.maxReplyTokens = null;   // the operator's "no limit"
    assert.ok(buildLitellmConfig(c).model_list.every((d) => !('max_tokens' in d.litellm_params)));
    assert.equal(ConfigSchema.safeParse({ proxy: { maxReplyTokens: 100 } }).success, false, 'too small to finish a thought');
});

// ---- the capacity explorer (/lol/capacity) ---------------------------------------
test('capacity explorer: /lol/capacity serves its page, scripts and data, open, and asks nothing off the farm', async () => {
    // No admin control: the page stays open, like /lol/self (it holds no secret and changes nothing).
    const server = startSelfServer({ httpPort: 0, getSnapshot: () => ({ name: 'T' }), host: '127.0.0.1' });
    await new Promise((r) => { if (server.listening) r(); else server.once('listening', r); });
    const base = `http://127.0.0.1:${server.address().port}`;
    try {
        const page = await fetch(`${base}/lol/capacity`);
        assert.equal(page.status, 200);
        assert.match(page.headers.get('content-type'), /^text\/html/);
        const html = await page.text();
        assert.ok(!/https?:\/\//i.test(html), 'no outside address (fonts, CDN): the page must work on a farm cut off from the internet');
        // Everything it loads comes from this server, with its type.
        const refs = [...new Set([...html.matchAll(/(?:src="|get\(')(\/lol\/capacity\/[^"']+)/g)].map((m) => m[1]))].sort();
        assert.deepEqual(refs, ['/lol/capacity/basalt.json', '/lol/capacity/catalog.json', '/lol/capacity/estimator.js', '/lol/capacity/measured.json', '/lol/capacity/scenarios.js']);
        for (const ref of refs) {
            const r = await fetch(base + ref);
            assert.equal(r.status, 200, ref);
            const body = await r.text();
            if (ref.endsWith('.json')) { assert.equal(r.headers.get('content-type'), 'application/json', ref); JSON.parse(body); }
            else { assert.match(r.headers.get('content-type'), /^text\/javascript/, ref); assert.ok(!/https?:\/\//i.test(body), `${ref} names no outside address`); }
        }
        assert.equal((await fetch(`${base}/lol/capacity/`)).status, 200, 'a trailing slash still finds the page');
        assert.equal((await fetch(`${base}/lol/capacity/selfServer.js`)).status, 404, 'a fixed list of files, not a folder');
        assert.ok(html.includes('href="/lol/admin"'), 'the page links back to the panel');
    } finally {
        server.close();
    }
    // The panel links to it in a new tab, which the Farm app opens in the system browser.
    const admin = fs.readFileSync(path.join(__dirname, '..', 'src', 'admin', 'index.html'), 'utf8');
    assert.ok(admin.includes('href="/lol/capacity" target="_blank"'), 'the panel links to the explorer');
    const farmApp = path.join(__dirname, '..', '..', 'farm-app');
    if (fs.existsSync(farmApp)) {   // a farm-only copy (the Farm app ships farm/ alone)
        assert.ok(/<webview id="admin"[^>]*\ballowpopups\b/.test(fs.readFileSync(path.join(farmApp, 'renderer', 'index.html'), 'utf8')),
            'without allowpopups Electron drops the panel\'s new-tab links before any handler sees them');
        assert.ok(/'web-contents-created'[^\n]*'webview'[^\n]*openLinksOutside/.test(fs.readFileSync(path.join(farmApp, 'src', 'main', 'index.ts'), 'utf8')),
            'the Farm app sends the webview\'s new-tab links to the system browser');
    }
});

test('capacity page: Basalt\'s measured rows are shown beside the estimates, for the GPU they were measured on, and never as an estimate (CAPACITY_BASALT_PLAN step 2)', () => {
    const dir = path.join(__dirname, '..', 'src', 'capacity');
    const Sc = require(path.join(dir, 'scenarios.js'));
    const cat = require(path.join(dir, 'catalog.json'));
    const basalt = require(path.join(dir, 'basalt.json'));
    const rows = Sc.basaltRows(basalt, cat);
    assert.deepEqual(rows.map((x) => [x.hw.id, x.model.id, x.row.farm, x.row.cold, x.row.underWay]), [
        ['rtx-pro-6000-ws', 'qwen4-35b-a3b', 48, 32, 64], ['dgx-spark', 'qwen4-35b-a3b', 16, 8, 16],
        ['rtx-pro-6000-ws', 'muse-glimmer-1.5-30b', null, 16, 48], ['rtx-pro-6000-ws', 'mistral-5-nano', null, 16, 32],
        ['dgx-spark', 'muse-glimmer-1.5-30b', null, 2, 2], ['dgx-spark', 'mistral-5-nano', null, 2, 4]]);
    assert.equal(rows[2].model.name, 'Muse Glimmer 1.5 30B', 'a model the catalog does not know is named by Basalt\'s library');
    // The class's figure is the result files' own (it read 16 for nine days after 32 had passed: CAPACITY_PAGE_PLAN).
    const files = path.join(__dirname, '..', '..', 'docs', 'spike', 'results');
    if (fs.existsSync(files)) {   // a farm-only copy has no docs
        const runs = fs.readdirSync(files).filter((f) => /^pro6000-farm.*-basalt0100-qwen4mxfp8-.*class/.test(f))
            .map((f) => JSON.parse(fs.readFileSync(path.join(files, f), 'utf8'))).filter((j) => j.people === 32);
        assert.ok(rows[0].row.says.people.includes(`in ${runs.filter((j) => j.cold.passes).length} runs of ${runs.length}`), 'the sentence counts the runs there are');
    }
    const pro = Sc.basaltNote(basalt, cat, 'rtx-pro-6000-ws', 'class');
    assert.ok(pro.text.startsWith('Qwen4 35B-A3B on Basalt, measured (2026-12-16 to 2026-12-30), not estimated: a class of 32 starting together passed the class rule through the farm in 23 runs of 25'), pro.text);
    assert.equal(Sc.basaltModelOf(basalt, 'Muse-Glimmer-1.5-30B-NVFP4 · Basalt'), 'muse-glimmer-1.5-30b', 'the served name → the library model');
    assert.ok(Sc.basaltNote(basalt, cat, 'rtx-pro-6000-ws', 'class', 'muse-glimmer-1.5-30b').text.startsWith('Muse Glimmer 1.5 30B on Basalt'), 'the model the farm serves first');
    assert.ok(pro.text.endsWith('For this use: it passed the gate\'s 28 checks, reads pictures and calls tools.'), pro.text);
    assert.ok(Sc.basaltNote(basalt, cat, 'dgx-spark', 'xr').text.includes('For this use: 42 of 45 on the coding agent\'s five tasks'));
    assert.ok(!Sc.basaltNote(basalt, cat, 'dgx-spark', 'rag').text.includes('For this use'), 'a use not measured on that GPU: the people only');
    assert.ok(!Sc.basaltNote(basalt, cat, 'rtx-pro-6000-ws', 'own').text.includes('For this use'), 'a card of one\'s own: the people only');
    assert.equal(Sc.basaltNote(basalt, cat, 'rtx-5090', 'class'), null, 'no row for this GPU: nothing is said');
    assert.equal(Sc.basaltNote(null, cat, 'rtx-pro-6000-ws', 'class'), null, 'no data: the page works without it');
    assert.deepEqual(Sc.basaltRows({ rows: [{ box: 'nope', model: 'qwen4-35b-a3b', says: { people: 'x' } }, { box: 'dgx-spark', model: 'qwen4-35b-a3b' }, null] }, cat), [], 'a row the catalog does not know, or with nothing to say, is left out');
    // The estimator is untouched by it: a class of 30 on a PRO 6000 is still vLLM's pick, and the page says whose the picks are.
    const html = fs.readFileSync(path.join(dir, 'index.html'), 'utf8');
    assert.ok(html.includes('<script id="basalt-data" type="application/json"></script>'), 'the standalone page can carry the rows');
    assert.ok(html.includes('The picks below are vLLM\\\'s.') && html.includes('Measured on Basalt'), 'said on the page');
    // Macro first (the owner, 2026-12-21: "more macro informations first then details to explain the macro"): the glance
    // block comes before the details, which fold the estimates, the controls and the table.
    const glance = html.indexOf('id="glance"'), more = html.indexOf('<details class="more" id="more">'), cards = html.indexOf('id="scenarios"'), matrix = html.indexOf('id="matrix"');
    assert.ok(glance > 0 && glance < more && more < cards && cards < matrix && html.indexOf('</details>', matrix) > matrix, 'at a glance, then the details holding the cards and the table');
    for (const t of ['At a glance', 'Which model for what', 'The machines, as measured']) assert.ok(html.includes(t), t);
});

test('capacity scenarios: needs filter the models, the picks cover the head count with room to spare, the answers are sane and stable', () => {
    const dir = path.join(__dirname, '..', 'src', 'capacity');
    const E = require(path.join(dir, 'estimator.js'));
    const Sc = require(path.join(dir, 'scenarios.js'));
    const cat = JSON.parse(fs.readFileSync(path.join(dir, 'catalog.json'), 'utf8'));
    E.init(cat, JSON.parse(fs.readFileSync(path.join(dir, 'measured.json'), 'utf8')));
    const model = (id) => cat.models.find((m) => m.id === id);
    const card = (id) => Sc.card(Sc.SCENARIOS.find((s) => s.id === id));
    const run = (id, hwId) => Sc.recommend(E, cat, card(id), { hwId });
    const names = (res) => res.picks.map((p) => `${p.model.id}@${p.hw.id}`);

    // Needs. The coding agent: tool calling and a strong agentic-coding score (Nemotron's SWE-bench Verified 52.8 is under
    // the bar; Gemma 4 26B's 17.4 is too, but LOL Vibe's own agent passed 12 of 15, which counts, 2026-11-06). A class sends
    // pictures. Long documents: 128k and a good model.
    const coding = card('xr').need;
    // Every use needs pictures (the owner, 2026-12-18: "vision whatever the model"), even one whose card does not ask.
    assert.equal(Sc.unmet(model('nemotron-3.5-lightning-30b-a3b'), card('rag').need), 'cannot read images');
    assert.equal(Sc.unmet({ ...model('nemotron-3.5-lightning-30b-a3b'), vision: true }, coding), 'no strong agentic-coding score');
    assert.equal(Sc.unmet(model('gemma-4-26b-a4b'), coding), null);
    assert.equal(Sc.unmet({ ...model('gemma-4-26b-a4b'), quality: model('gemma-4-26b-a4b').quality.filter((q) => !/^LOL Vibe/.test(q.benchmark)) }, coding), 'no strong agentic-coding score', 'without our own run, the outside scores alone would not do');
    assert.equal(Sc.unmet(model('qwen3.6-35b-a3b'), coding), null);
    assert.equal(Sc.unmet(model('qwen3.8-27b'), coding), null);
    assert.equal(Sc.unmet({ ...model('qwen3.6-35b-a3b'), tools: false }, coding), 'no tool calling');
    assert.equal(Sc.unmet(model('nemotron-3.5-lightning-30b-a3b'), card('class').need), 'cannot read images');
    assert.equal(Sc.unmet({ ...model('qwen3.6-35b-a3b'), context_native: 65536 }, card('reports').need), 'reads at most 64k');
    assert.equal(Sc.unmet({ ...model('gpt-oss-120b'), vision: true }, card('reports').need), 'a weaker model than this needs');

    const all = Sc.SCENARIOS.map((s) => run(s.id));
    for (const res of all) {
        const sc = res.scenario, n = sc.people;
        assert.ok(res.picks.length >= 1 && res.picks.length <= 3, `${sc.id}: 1-3 picks`);
        assert.equal(new Set(res.picks.map((p) => p.hw.id)).size, res.picks.length, `${sc.id}: one pick per box`);
        for (const p of res.picks) {
            const at = `${sc.id}: ${p.model.id}@${p.hw.id}`;
            assert.ok(p.r.people.low >= n && p.r.people.mid >= Math.ceil(n * 1.2), `${at} covers ${n} with room to spare`);
            assert.equal(Sc.unmet(p.model, sc.need), null, `${at} meets the needs`);
            if (n > 2) assert.ok(!p.r.checkpoint.gguf, `${at}: llama.cpp-only pairs never carry more than two people`);
            if (n > 2) assert.ok(!/single-person/i.test(p.hw.name), `${at}: a single-person GeForce card never carries a group`);
            assert.ok(/^Covers your \d+ with \d+/.test(p.reason) && p.reason.includes(p.r.confidence), `${at} says why, and how sure`);
        }
        const key = sc.rank === 'quality' ? (p) => -(Sc.score(p.model) ?? -1) : (p) => p.hw.price_eur_ttc || Infinity;
        res.picks.forEach((p, i) => i && assert.ok(key(res.picks[i - 1]) <= key(p), `${sc.id}: ranked by ${sc.rank}`));
    }
    // Documents with 5: the cheapest box that serves 5 with room to spare is one DGX Spark, measured.
    const rag = all[0];
    assert.equal(names(rag)[0], 'qwen3.6-35b-a3b@dgx-spark');
    assert.equal(rag.picks[0].r.confidence, 'measured');
    // A class of 30: no Spark, and the card says why; the studio's PRO 6000 covers it with Qwen3.6, measured.
    const cls = run('class', 'rtx-pro-6000-ws');
    assert.ok(!cls.picks.some((p) => p.hw.id.startsWith('dgx-spark')));
    assert.ok(cls.whyNot.some((w) => w.hw.id === 'dgx-spark' && /not your 30/.test(w.text)), 'why not a Spark');
    // The class card favours people (owner 2026-11-09): Qwen3.6's 96 beat Gemma 4 26B's 40 although Gemma's index is higher
    // (46 against 43.4); a lead under 10 % would be a tie the better model wins.
    assert.equal(card('class').prefer, 'people');
    assert.equal(cls.thisFarm.model.id, 'qwen3.6-35b-a3b');
    assert.ok(cls.thisFarm.covers && cls.thisFarm.r.confidence === 'measured');
    const gem = Sc.recommend(E, { ...cat, models: [model('gemma-4-26b-a4b')] }, card('class'), { hwId: 'rtx-pro-6000-ws' }).thisFarm;
    assert.equal(gem.r.people.mid, 40, 'Gemma 4 26B: the measured 40, not the 123 its config alone gave');
    // Vibe-coding with 10 on a Spark farm: this farm falls short (measured 8 at 64k), and says so.
    const xr = run('xr', 'dgx-spark');
    assert.equal(xr.thisFarm.model.id, 'qwen3.6-35b-a3b');
    assert.ok(!xr.thisFarm.covers && /not your 10/.test(xr.thisFarm.reason));
    // The Computer for 20: no blind model any more (Nemotron was the head-count pick until 2026-12-18). The PRO 6000 covers
    // them with Qwen3.6, measured; on a Spark the best model that sees falls short, and the card says so.
    const shop = run('workshop', 'rtx-pro-6000-ws').thisFarm;
    assert.ok(shop.model.id === 'qwen3.6-35b-a3b' && shop.covers && shop.r.confidence === 'measured');
    const sparkShop = run('workshop', 'dgx-spark').thisFarm;
    assert.ok(sparkShop.model.vision && !sparkShop.covers && /not your 20/.test(sparkShop.reason), sparkShop.reason);
    // Nothing recommended is blind, on any card, for any box.
    for (const s of Sc.SCENARIOS) for (const hwId of [undefined, 'dgx-spark', 'rtx-pro-6000-ws']) {
        const res = run(s.id, hwId);
        for (const p of [...res.picks, ...(res.thisFarm && res.thisFarm.model ? [res.thisFarm] : [])]) assert.ok(p.model.vision, `${s.id}@${hwId}: ${p.model.id} sees`);
    }
    // Preferring people, a lead under 10 % is a tie the better model wins (2026-10-27): documents at 64k on the PRO 6000,
    // Nemotron 64 against Qwen3.6 63, both at the spike's highest level → Qwen3.6. A real lead still picks the most people:
    // at 32k Nemotron serves 192 against Qwen3.6's 109 (measured 160 / 96 when everyone asks together) → Nemotron. The
    // arithmetic of the tie, so Nemotron here is a copy marked as seeing: the real one is never picked.
    const pair = { ...cat, models: ['qwen3.6-35b-a3b', 'nemotron-3.5-lightning-30b-a3b'].map((id) => ({ ...model(id), vision: true })) };
    const docsAt = (context) => {
        const sc = card('rag'); sc.est = { ...sc.est, context }; sc.need = { ...sc.need, minContext: context }; sc.prefer = 'people';
        const one = (id) => E.estimate('rtx-pro-6000-ws', id, sc.est).people.mid;
        return { pick: Sc.recommend(E, pair, sc, { hwId: 'rtx-pro-6000-ws' }).thisFarm.model.id, nem: one('nemotron-3.5-lightning-30b-a3b'), qwen: one('qwen3.6-35b-a3b') };
    };
    const d64 = docsAt(65536);
    assert.ok(d64.nem > d64.qwen && d64.nem - d64.qwen < 0.1 * d64.nem, `a lead under 10 % at 64k: ${d64.nem} vs ${d64.qwen}`);
    assert.equal(d64.pick, 'qwen3.6-35b-a3b', 'a tie: the better model (BenchLM 43 against 21) wins');
    const d32 = docsAt(32768);
    assert.ok(d32.nem >= 1.5 * d32.qwen, `a real lead at 32k: ${d32.nem} vs ${d32.qwen}`);
    assert.equal(d32.pick, 'nemotron-3.5-lightning-30b-a3b', 'a real lead: the most people');
    // What the farm serves now comes first on its own box when it covers the head count (the PRO 6000 on Qwen3.6).
    const served = Sc.recommend(E, cat, card('workshop'), { hwId: 'rtx-pro-6000-ws', servedId: 'qwen3.6-35b-a3b' }).thisFarm;
    assert.ok(served.served && served.model.id === 'qwen3.6-35b-a3b' && served.covers);
    // ... but not when it falls short (vibe-coding with 10 on a Spark: the best there is shown, not served).
    assert.ok(!Sc.recommend(E, cat, card('xr'), { hwId: 'dgx-spark', servedId: 'qwen3.6-35b-a3b' }).thisFarm.served);
    // A GeForce farm with 20 people: the card says it is a one-person card, not a covering pick.
    const g = run('workshop', 'rtx-5090').thisFarm;
    assert.ok(g && !g.covers && /one person/.test(g.reason), g && g.reason);
    // A 12 GB card: nothing fits it on vLLM, so it says what llama.cpp would do and that it is not enough.
    const small = run('rag', 'rtx-4070').thisFarm;
    assert.ok(small.llama && !small.covers && /llama\.cpp/.test(small.reason));
    // Stable: the same answers twice.
    assert.deepEqual(Sc.SCENARIOS.map((s) => names(run(s.id))), all.map(names));
    // Your own: the use's needs and inputs, with the person's head count and way of working.
    const own = Sc.scenario('coding', 3, 'every');
    assert.deepEqual([own.people, own.est.mode, own.est.context, own.need.tools], [3, 'every', 65536, true]);

    // This farm: the GPU nvidia-smi names maps to its catalog box; an unknown one to the largest box with no more memory.
    const hw = (gpu, vramGb) => Sc.matchHardware(cat, { gpu, vramGb });
    assert.deepEqual(hw('NVIDIA GB10', 119), { id: 'dgx-spark', exact: true, gpu: 'NVIDIA GB10', vramGb: 119 });
    assert.equal(hw('NVIDIA RTX PRO 6000 Blackwell Workstation Edition', 96).id, 'rtx-pro-6000-ws');
    assert.equal(hw('NVIDIA RTX PRO 6000 Blackwell Max-Q Workstation Edition', 96).id, 'rtx-pro-6000-maxq');
    assert.equal(hw('NVIDIA RTX PRO 5000 Blackwell', 72).id, 'rtx-pro-5000-72');
    assert.equal(hw('NVIDIA GeForce RTX 4070', 12).id, 'rtx-4070');
    assert.equal(hw('NVIDIA GeForce RTX 4070 Ti SUPER', 16).exact, false, 'a 16 GB 4070 is not the 12 GB catalog card');
    assert.deepEqual(hw('NVIDIA RTX A6000', 48), { id: 'rtx-pro-5000-48', exact: false, gpu: 'NVIDIA RTX A6000', vramGb: 48 });
    assert.equal(hw('Unknown GPU', 0), null);
    // ... and the model it serves to its catalog entry, whatever the engine calls it.
    assert.equal(Sc.matchModel(cat, 'gemma4:12b').id, 'gemma-4-12b');
    assert.equal(Sc.matchModel(cat, 'nvidia/Qwen3.6-35B-A3B-NVFP4').id, 'qwen3.6-35b-a3b');
    assert.equal(Sc.matchModel(cat, 'Qwen3.8-27B-UD-IQ2_S').id, 'qwen3.8-27b');
    assert.equal(Sc.matchModel(cat, 'nemotron-3.5-lightning:30b').id, 'nemotron-3.5-lightning-30b-a3b');
    assert.equal(Sc.matchModel(cat, 'assistant'), null);
});

// ---- vLLM run by the farm (docs/archive/plans/VLLM_MANAGED_PLAN.md §11.1, items 1-14) ------------------------------------
const V = require('../src/vllm');
const { engineOf } = require('../src/litellm');
const FIX = path.join(__dirname, 'fixtures');
const GIB = 2 ** 30;
const PRO = 'NVIDIA RTX PRO 6000 Blackwell Workstation Edition';
// The production box's operator-run vLLM, as its lol.config.json declared it on 2026-10-07 (the external block).
const PROD_EXTERNAL = { enabled: true, alias: 'Qwen3.6', baseUrl: 'http://127.0.0.1:8100/v1', model: 'qwen3.6-35b-a3b', contextLength: 65536, parallel: 48, vision: true, label: 'Qwen3.6-35B-A3B (vLLM)', presencePenalty: 1.5 };
// What the take-over (§9.3) builds from it: the same model, name and settings, now run by the farm.
function takeOverConfig() {
    const c = defaultConfig();
    Object.assign(c.vllm, { enabled: true, root: '/home/ateliernum/lol-spike', port: 8100, alias: 'Qwen3.6', model: 'qwen3.6-35b-a3b', contextLength: 65536, parallel: 48, kvCacheGib: 50 });
    return c;
}
// serve.sh's own ARGS block (the operator's path), as `vllm serve` receives it: read from the script, so the
// adoption test and the script cannot drift apart.
function serveShArgv(root) {
    const sh = fs.readFileSync(path.join(__dirname, '..', 'vllm', 'serve.sh'), 'utf8');
    const block = /\nARGS=\(\n([\s\S]*?)\n\)\n/.exec(sh)[1];
    const words = [];
    for (const line of block.split('\n')) {
        for (const m of line.replace(/(^|\s)#.*$/, '').matchAll(/'([^']*)'|"([^"]*)"|(\S+)/g)) words.push(m[1] ?? m[2] ?? m[3]);
    }
    const folder = /MODEL="\$\{LOL_VLLM_MODEL:-\$ROOT\/hf\/([^}]+)\}"/.exec(sh)[1];
    return [`${root}/hf/${folder}`, ...words.map((w) => w.replace('$SOCK', `${root}/run/vllm.sock`))];
}
const serveOn = (c, e) => { c.llamacpp.enabled = e === 'llamacpp'; c.vllm.enabled = e === 'vllm'; c.external.enabled = e === 'external'; };

test('vLLM config: its defaults, the three measured models, and what it refuses (§11.1-1)', () => {
    const v = defaultConfig().vllm;
    assert.deepEqual(
        { ...v, library: undefined },
        { enabled: false, root: null, distro: null, port: 8100, alias: 'assistant', model: 'qwen3.6-35b-a3b', contextLength: 131072, parallel: 'auto', maxNumSeqs: 'auto', kvCacheGib: 'auto', ocrReserveGib: 9, marginPct: 8, minFreeGb: 'auto', version: '0.33.0', extraArgs: [], library: undefined, removed: [] },
    );
    assert.deepEqual(v.library.map((e) => [e.id, e.repo, e.vision, e.presencePenalty, e.measured]), [
        ['qwen3.6-35b-a3b', 'nvidia/Qwen3.6-35B-A3B-NVFP4', true, 1.5, 'qwen36'],
        ['qwen3.8-27b-nvfp4', 'nvidia/Qwen3.8-27B-NVFP4', true, null, 'qwen38'],
        ['gemma-4-12b', 'unsloth/gemma-4-12b-it-NVFP4', true, null, 'gemma4'],
        ['qwen3-omni-30b-a3b', 'Qwen/Qwen3-Omni-30B-A3B-Instruct', true, null, 'omni'],
        ['gemma-4-26b', 'nvidia/Gemma-4-26B-A4B-NVFP4', true, null, 'gemma426'],
    ]);
    // Every built-in sees pictures (the owner, 2026-12-18): Nemotron 3.5 Lightning and Flint left the list that day, and a
    // list a farm saved drops what is marked blind (the PRO 6000's had Nemotron); a model it served stays named, and
    // planFor asks for another rather than switching on its own.
    assert.ok(v.library.every((e) => e.vision === true));
    const nemSaved = { id: 'nemotron-3.5-lightning', label: 'Nemotron 3.5 Lightning 30B-A3B · NVFP4', repo: 'nvidia/NVIDIA-Nemotron-3.5-Lightning-30B-A3B-NVFP4', vision: false };
    const saved = ConfigSchema.parse({ vllm: { model: 'nemotron-3.5-lightning', library: [v.library[0], nemSaved, { id: 'mine', label: 'Mine', repo: 'me/mine' }] } }).vllm;
    assert.deepEqual(saved.library.map((e) => e.id), ['qwen3.6-35b-a3b', 'mine', 'qwen3.8-27b-nvfp4', 'gemma-4-12b', 'qwen3-omni-30b-a3b', 'gemma-4-26b'], 'blind out, an added model (vision unknown) kept');
    assert.equal(saved.model, 'nemotron-3.5-lightning');
    assert.match(require('../src/vllm').planFor({ ...defaultConfig(), vllm: saved }, null).reason, /not in the vLLM list: pick one there/);
    // A blind model is refused where it comes in, not dropped later (the advisor, 2026-12-18): Add from a folder or a
    // path the check found blind; and a built-in saved blind (a take-over of a hand-set server, whose `vision` is false
    // by default) keeps its place and its own vision instead of vanishing with the built-in never re-added.
    const Vm = require('../src/vllm');
    assert.equal(Vm.newLibraryEntry({ folder: 'text-only' }, v.library, [{ folder: 'text-only', gb: 12, vision: false }]).error, 'text-only does not read pictures, and every model this farm serves must. Add a model that sees images.');
    assert.match(Vm.newLibraryEntry({ path: '/srv/models/text-only' }, v.library).error || '', /^$/, 'a path with nothing found: vision unknown, accepted');
    assert.equal(Vm.newLibraryEntry({ path: '/srv/models/text-only', found: { vision: false } }, v.library).error, 'text-only does not read pictures, and every model this farm serves must. Add a model that sees images.');
    // By its Hub name nothing is known of a model until it is on the disk: choosing it is refused then (review
    // 2026-12-21: the retired Nemotron came back by its name, and the farm served it). A built-in keeps its own word.
    const byName = Vm.newLibraryEntry({ repo: 'nvidia/NVIDIA-Nemotron-3.5-Lightning-30B-A3B-NVFP4' }, v.library, []).entry;
    assert.equal(byName.vision, null, 'unknown when added by name');
    const withIt = ConfigSchema.parse({ vllm: { library: [...v.library, byName] } });
    const onDisk = (entry, vision) => ({ root: withIt.vllm.root, installs: [], models: [{ folder: Vm.folderOf(entry), gb: 21.6, vision, native: 262144, partial: false }] });
    assert.equal(Vm.applyChange(withIt, { model: byName.id }, { st: onDisk(byName, false) }).error, 'NVIDIA-Nemotron-3.5-Lightning-30B-A3B-NVFP4 does not read pictures, and every model this farm serves must. Add a model that sees images.');
    assert.equal(Vm.applyChange(withIt, { model: byName.id }, { st: onDisk(byName, true) }).patch.model, byName.id, 'the same folder seen to read pictures is chosen');
    const builtIn = withIt.vllm.library.find((e) => e.id === 'qwen3.8-27b-nvfp4');
    assert.equal(Vm.applyChange(withIt, { model: builtIn.id }, { st: onDisk(builtIn, false) }).patch.model, builtIn.id, 'a built-in is never refused on the folder check');
    const blindQwen = ConfigSchema.parse({ vllm: { library: [{ ...v.library[0], vision: false }] } }).vllm.library;
    assert.deepEqual([blindQwen[0].id, blindQwen[0].vision, blindQwen.filter((e) => e.id === 'qwen3.6-35b-a3b').length], ['qwen3.6-35b-a3b', true, 1]);
    assert.equal(v.library[0].args.join(' '), '--kv-cache-dtype fp8 --enable-prefix-caching --mamba-cache-mode align --reasoning-parser qwen3 --enable-auto-tool-choice --tool-call-parser qwen3_xml --safetensors-load-strategy prefetch', 'the spike\'s flags, as serve.sh runs them');
    // FARM_START_PLAN step 4 (measured 2026-11-24: Qwen3.6's weights 31 → 15 s from a cold disk, nothing lost warm): every
    // built-in read from safetensors and under 25 GB prefetches its files; not Qwen3-Omni (70 GB, unmeasured, near a
    // smaller box's memory).
    const prefetches = (e) => / --safetensors-load-strategy prefetch( |$)/.test(` ${e.args.join(' ')}`);
    assert.deepEqual(v.library.filter(prefetches).map((e) => e.id), ['qwen3.6-35b-a3b', 'qwen3.8-27b-nvfp4', 'gemma-4-12b', 'gemma-4-26b']);
    assert.ok(defaultConfig().vllm.library[0].args !== v.library[0].args, 'each config gets its own copy of the library');
    const ok = (vllm) => ConfigSchema.safeParse({ vllm }).success;
    assert.ok(!ok({ bogus: 1 }), 'strict: an unknown key in the block');
    assert.ok(!ok({ library: [{ id: 'a', label: 'A', bogus: 1 }] }), 'strict: an unknown key in a model');
    for (const id of ['Qwen', '-a', 'a b', 'a/b', 'x'.repeat(65)]) assert.ok(!ok({ library: [{ id, label: 'x' }] }), `id ${id}`);
    assert.ok(ok({ library: [{ id: 'qwen3-0.6b_x', label: 'x', folder: 'Qwen3-0.6B', repo: 'Qwen/Qwen3-0.6B' }] }));
    assert.ok(!ok({ library: [{ id: 'a', label: 'x', folder: '../etc' }] }) && !ok({ library: [{ id: 'a', label: 'x', repo: 'no-owner' }] }));
    for (const root of ['~', '~/lol-vllm', '/home/me/lol-vllm', '/srv/a.b/c-d']) assert.ok(ok({ root }), root);
    for (const root of ['lol-vllm', '/home/me/../root', '~/..', '/a/./b', '/a b', '~user/x', 'C:\\vllm', '/a/']) assert.ok(!ok({ root }), root);
    assert.ok(ok({ parallel: 1 }) && ok({ parallel: 512 }) && !ok({ parallel: 0 }) && !ok({ parallel: 513 }) && !ok({ parallel: 'many' }));
    assert.ok(ok({ kvCacheGib: 1 }) && ok({ kvCacheGib: 'auto' }) && !ok({ kvCacheGib: 0.5 }));
    assert.ok(ok({ contextLength: 4096 }) && !ok({ contextLength: 4095 }));
    // 128k by default (CONTEXT_128K_PLAN): a file that does not name the context follows it, one that does keeps its own.
    assert.equal(ConfigSchema.parse({ vllm: { enabled: true } }).vllm.contextLength, 131072);
    assert.equal(ConfigSchema.parse({ vllm: { enabled: true, contextLength: 65536 } }).vllm.contextLength, 65536);
    assert.ok(ok({ minFreeGb: 0 }) && !ok({ minFreeGb: -1 }) && !ok({ distro: 'Ubuntu 24' }));
});

test('engineOf: external > vLLM > llama.cpp > Ollama over every combination, with or without a vllm block (§11.1-2)', () => {
    for (let i = 0; i < 16; i++) {
        const c = defaultConfig();
        c.external.enabled = !!(i & 1); c.vllm.enabled = !!(i & 2); c.llamacpp.enabled = !!(i & 4);
        if (i & 8) delete c.vllm;   // a config from before vLLM was an engine
        const want = c.external.enabled ? 'external' : (c.vllm && c.vllm.enabled) ? 'vllm' : c.llamacpp.enabled ? 'llamacpp' : 'ollama';
        assert.equal(engineOf(c), want, `combination ${i}`);
        assert.equal(ollamaServes(c), want === 'ollama', `combination ${i}`);
    }
});

test('vLLM route: hosted_vllm to serve.sh\'s relay, the model\'s presence penalty and vision, no reply cap, no Ollama, peers (§11.1-3)', () => {
    const c = defaultConfig();
    c.vllm.enabled = true;
    let doc = buildLitellmConfig(c);
    assert.equal(doc.model_list.length, 1, 'no Ollama deployment beside it');
    const [d] = doc.model_list;
    assert.equal(d.model_name, 'assistant');
    assert.deepEqual(d.litellm_params, { model: 'hosted_vllm/qwen3.6-35b-a3b', api_base: 'http://127.0.0.1:8100/v1', api_key: 'sk-lol-vllm', presence_penalty: 1.5 });
    assert.deepEqual(d.model_info, { supports_vision: true });
    assert.equal(doc.router_settings.disable_cooldowns, true, 'alone: nothing to fail over to');
    c.vllm.model = 'qwen3.8-27b-nvfp4'; c.vllm.port = 8299;
    doc = buildLitellmConfig(c);
    assert.deepEqual(doc.model_list[0].litellm_params, { model: 'hosted_vllm/qwen3.8-27b-nvfp4', api_base: 'http://127.0.0.1:8299/v1', api_key: 'sk-lol-vllm' }, 'no presence penalty');
    assert.deepEqual(doc.model_list[0].model_info, { supports_vision: true });
    // A model marked blind (no built-in since 2026-12-18; an entry in memory, as a parsed list would drop it): no vision.
    c.vllm.library.push({ ...c.vllm.library[1], id: 'blind', vision: false }); c.vllm.model = 'blind';
    assert.ok(!('model_info' in buildLitellmConfig(c).model_list[0]), 'a blind model is never said to see');
    // A model whose vision the checkpoint says (null in the list): what the farm read from its folder.
    c.vllm.library.push({ ...c.vllm.library[1], id: 'mine', vision: null }); c.vllm.model = 'mine';
    assert.ok(!('model_info' in buildLitellmConfig(c).model_list[0]));
    c.vllm.visionResolved = true;
    assert.deepEqual(buildLitellmConfig(c).model_list[0].model_info, { supports_vision: true });
    // Coordinator peers serving the same name aggregate; the others do not.
    c.vllm.model = 'qwen3.6-35b-a3b';
    doc = buildLitellmConfig(c, [{ openaiBaseUrl: 'http://10.0.0.9:4000/v1', models: ['assistant'] }, { openaiBaseUrl: 'http://10.0.0.8:4000/v1', models: ['other'] }]);
    assert.deepEqual(doc.model_list.map((x) => x.litellm_params.model), ['hosted_vllm/qwen3.6-35b-a3b', 'openai/assistant']);
    assert.ok(!doc.router_settings.disable_cooldowns, 'two deployments: failover');
});

test('vLLM route, golden: the take-over\'s routing is production\'s external routing apart from api_key, so the take-over need not restart the proxy (§11.1-3)', () => {
    const ext = defaultConfig();
    Object.assign(ext.external, PROD_EXTERNAL);
    const managed = takeOverConfig();
    const a = toYaml(buildLitellmConfig(ext)); const b = toYaml(buildLitellmConfig(managed));
    assert.notEqual(a, b);
    assert.equal(b.replace('api_key: sk-lol-vllm', 'api_key: sk-lol-external'), a);
});

test('vLLM in the snapshot: the engine, its seats and window, its one name; healthy while it starts, not once stopped (§11.1-4)', () => {
    const c = defaultConfig();
    Object.assign(c.vllm, { enabled: true, alias: 'Qwen3.6', parallelResolved: 48 });
    const be = backendInfo(c, {});
    assert.deepEqual(be, { engine: 'vllm', alias: 'Qwen3.6', model: 'Qwen3.6 35B-A3B · NVFP4', contextLength: 131072, contextAuto: false, contextPerSlot: 131072, slots: 48, slotsVerified: true, mtp: false, kvCacheType: 'fp8', audio: false, replyTokens: 32768 });
    assert.equal(backendInfo({ ...c, vllm: { ...c.vllm, model: 'qwen3.8-27b-nvfp4' } }, {}).mtp, true, 'Qwen3.8 drafts with its MTP layer (VLLM_DRAFT_PLAN)');
    delete c.vllm.parallelResolved;
    assert.equal(backendInfo(c, {}).slots, 4, 'Automatic, before it is worked out');
    c.vllm.parallel = 12;
    assert.equal(backendInfo(c, {}).slots, 12);
    c.vllm.parallelResolved = 48;
    const job = { kind: 'engine', label: 'Starting vLLM', message: 'reading the model', percent: null, done: false };
    const starting = buildSnapshot(c, { proxyUp: true, engineUp: true, getJob: () => job });
    assert.deepEqual(starting.models, [{ id: 'Qwen3.6', underlying: 'Qwen3.6 35B-A3B · NVFP4', default: true, catalog: 'qwen3.6-35b-a3b', plain: true }], 'one model; the Ollama catalog is standby');
    assert.equal(starting.healthy, true, 'a planned start keeps clients on this farm');
    assert.deepEqual(starting.busy, { kind: 'engine', label: 'Starting vLLM', message: 'reading the model', percent: null });
    assert.equal(starting.capacity.slots, 48);
    for (const [why, getJob] of [['stopped', () => null], ['the memory guard', () => null], ['the restart after a crash', () => ({ ...job, label: 'Restarting vLLM after it stopped unexpectedly' })]]) {
        assert.equal(buildSnapshot(c, { proxyUp: true, engineUp: false, getJob }).healthy, false, `${why}: clients go elsewhere`);
    }
    // The contract carries both: starting (healthy, busy) and serving.
    const ex = contractExamples().filter((e) => e.snap.backend.engine === 'vllm');
    assert.deepEqual(ex.map((e) => [e.snap.healthy, e.snap.busy && e.snap.busy.label]), [[true, 'Starting vLLM'], [true, null]]);
});

test('names move across all four engines: the name chats are bound to survives every switch (§11.1-5)', () => {
    const E = ['ollama', 'llamacpp', 'vllm', 'external'];
    const own = { llamacpp: 'lc-name', vllm: 'vl-name', external: 'ex-name' };
    const defId = (c) => buildSnapshot(c, {}).models.find((m) => m.default).id;
    const variants = {
        'a per-model Ollama name': (c) => { c.models = [{ id: 'gemma4:12b', default: true, alias: 'tutor' }, { id: 'qwen3:8b' }]; },
        'the global Ollama name': (c) => { c.modelAlias = 'helper'; },
        'an unnamed Ollama default': () => {},
    };
    let n = 0;
    for (const [vname, setup] of Object.entries(variants)) {
        for (const from of E) {
            for (const to of E) {
                const c = defaultConfig(); setup(c);
                for (const e of Object.keys(own)) c[e].alias = own[e];
                serveOn(c, from);
                const before = defId(c); const frozen = JSON.stringify(c);
                const plan = carryNameAcross(c, from, to);
                assert.equal(JSON.stringify(c), frozen, 'carryNameAcross is pure');
                if (from === to) { assert.deepEqual(plan, {}); continue; }
                applyNamePlan(c, plan); serveOn(c, to);
                if (from === 'ollama' && before === defaultConfig().models[0].id) assert.equal(defId(c), own[to], `${vname}: ${from} → ${to}: a raw checkpoint id is not carried`);
                else assert.equal(defId(c), before, `${vname}: ${from} → ${to} keeps "${before}"`);
                if (from === 'ollama') assert.equal(c.modelAlias ?? null, null, 'the serving engine holds the one name');
                n++;
            }
        }
    }
    assert.equal(n, 36);
    // Never two models under one name: another catalog model already answers to it.
    const c = defaultConfig();
    c.models = [{ id: 'gemma4:12b', default: true }, { id: 'qwen3:8b', alias: 'vl-name' }];
    c.vllm.alias = 'vl-name'; serveOn(c, 'vllm');
    assert.deepEqual(carryNameAcross(c, 'vllm', 'ollama'), {});
});

test('a vLLM that cannot serve falls back to Ollama under its name, in memory only; an external server falls to vLLM first (§11.1-5)', () => {
    const snapId = (c) => buildSnapshot(c, {}).models.find((m) => m.default).id;
    let c = defaultConfig();
    Object.assign(c.vllm, { enabled: true, alias: 'Qwen3.6' }); c.llamacpp.enabled = true;
    assert.deepEqual(engineFallback(c, 'vllm'), { modelAlias: 'Qwen3.6' });
    assert.equal(engineOf(c), 'ollama', 'Ollama, never llama.cpp');
    assert.equal(snapId(c), 'Qwen3.6');
    c = defaultConfig();
    Object.assign(c.vllm, { enabled: true, alias: 'Qwen3.6' });
    c.models = [{ id: 'gemma4:12b', default: true, alias: 'tutor' }];
    assert.deepEqual(engineFallback(c, 'vllm'), {}, 'the operator\'s own Ollama name wins');
    c = defaultConfig();
    Object.assign(c.external, { enabled: true, alias: 'deepseek' }); c.vllm.enabled = true;
    assert.deepEqual(engineFallback(c, 'external'), { vllmAlias: 'deepseek' });
    assert.equal(engineOf(c), 'vllm');
    assert.equal(snapId(c), 'deepseek');
    engineFallback(c, 'vllm');
    assert.equal(snapId(c), 'deepseek', 'and Ollama after it, still under the name chats are bound to');
});

test('vLLM launch: the farm\'s whole argv, its environment, and how a script runs on Windows and Linux (§11.1-6)', () => {
    const st = V.parseStatus(['home=/home/me', 'arch=x86_64', `gpu=${PRO}, 97887, 95272, 12.0`, 'mem_total_kb=98875528', 'mem_available_kb=91993964',
        'disk_free_kb=600000000', 'install=/home/me/lol-vllm 0.30.0', 'model=Qwen3.6-35B-A3B-NVFP4 22880000 vision=1 native=262144 partial=0'].join('\n'));
    const c = defaultConfig();
    c.vllm.enabled = true;
    const mem = { unified: false, totalGib: 95.59, freeGib: 93.04 };
    // The default, 128k (CONTEXT_128K_PLAN): vLLM 0.33.0's measured 24 people, 64 at once for vLLM, room for 37.
    let p = V.planFor(c, st, mem);
    assert.deepEqual([p.seats, p.seatsSource, p.maxNumSeqs, p.kvGib, p.peopleFit, p.argv[3]], [24, 'measured', 64, 52, 37, '131072']);
    // The rest at 64k, the live farm's setting.
    c.vllm.contextLength = 65536;
    p = V.planFor(c, st, mem);
    assert.ok(p.ok, p.reason);
    assert.equal(p.folderPath, '/home/me/lol-vllm/hf/Qwen3.6-35B-A3B-NVFP4');
    assert.deepEqual([p.seats, p.seatsSource, p.maxNumSeqs, p.kvGib, p.peopleFit], [48, 'measured', 128, 52, 69]);
    // A web address a request names is never fetched (review 2026-12-21 M5): one allowed domain that no address has,
    // ahead of the model's own flags.
    assert.deepEqual(p.argv, ['--served-model-name', 'qwen3.6-35b-a3b', '--max-model-len', '65536', '--max-num-seqs', '128', '--kv-cache-memory-bytes', String(52 * GIB),
        '--allowed-media-domains', 'lol-no-web-media.invalid',
        ...c.vllm.library[0].args, '--override-generation-config', '{"max_new_tokens":32768}']);
    assert.deepEqual(V.NO_WEB_MEDIA, ['--allowed-media-domains', 'lol-no-web-media.invalid']);
    // An operator who names a domain in the farm's extra arguments keeps it: vLLM takes a repeated flag's last value.
    const own = JSON.parse(JSON.stringify(c)); own.vllm.extraArgs = ['--allowed-media-domains', 'pictures.school.example'];
    assert.equal(V.flagMap(V.planFor(own, st, mem).argv)['--allowed-media-domains'], 'pictures.school.example');
    // A server that runs without the flag (started by hand, or by a farm from before it) is kept as it runs; one that
    // runs with a domain of its own differs from the farm's, as any other flag would.
    const sAd = V.settingsOf(c, '/home/me/lol-vllm');
    const without = p.argv.filter((a, i, all) => a !== '--allowed-media-domains' && all[i - 1] !== '--allowed-media-domains');
    assert.ok(!without.includes('lol-no-web-media.invalid') && without.length === p.argv.length - 2);
    assert.deepEqual(V.adoptable(c, { argv: [sAd.modelPath, ...without], port: 8100, minFreeGb: 'auto' === c.vllm.minFreeGb ? 8 : c.vllm.minFreeGb }, { root: '/home/me/lol-vllm' }).diff.filter((k) => k === '--allowed-media-domains'), [], 'kept without it');
    assert.ok(V.adoptable(c, { argv: [sAd.modelPath, ...without, '--allowed-media-domains', 'elsewhere.example'], port: 8100, minFreeGb: 8 }, { root: '/home/me/lol-vllm' }).diff.includes('--allowed-media-domains'), 'a domain of its own is a difference');
    assert.deepEqual(Buffer.from(p.env.LOL_VLLM_ARGS_B64, 'base64').toString('utf8').split('\0'), p.argv, 'serve.sh decodes exactly this');
    assert.deepEqual({ ...p.env, LOL_VLLM_ARGS_B64: undefined }, { LOL_VLLM_DAEMON: '1', LOL_VLLM_ROOT: '/home/me/lol-vllm', LOL_VLLM_PORT: '8100', LOL_VLLM_MODEL: p.folderPath, LOL_VLLM_ARGS_B64: undefined });
    c.proxy.maxReplyTokens = null; c.vllm.extraArgs = ['--enforce-eager'];
    p = V.planFor(c, st, mem);
    assert.ok(!p.argv.includes('--override-generation-config'), 'no reply limit: no override');
    assert.equal(p.argv[p.argv.length - 1], '--enforce-eager', 'the extra flags come last');
    // Unified memory (DGX Spark): the memory guard's 8 GB and 4 compile jobs.
    p = V.planFor(c, { ...st, gpu: { name: 'NVIDIA GB10', totalGib: null, freeGib: null, cap: 12.1 } }, { unified: true, totalGib: 119.2, memAvailableGib: 110 });
    // The pool is 59 GiB uncapped (poolGib, §6), then capped at what 32 requests at once can hold at 64k, plus 10 %.
    assert.deepEqual([p.env.LOL_VLLM_MIN_FREE_GB, p.env.MAX_JOBS, p.seats, p.maxNumSeqs, p.kvGib, p.kvWhy.capped], ['8', '4', 8, 32, 27, true]);
    // vLLM's start gate (DEVLOG 2026-12-01): its default 0.92 of the Spark's memory free refused every start there, so
    // the farm passes a fraction that always passes, before the operator's own flags (which still win).
    assert.deepEqual(p.argv.slice(-3), ['--gpu-memory-utilization', '0.01', '--enforce-eager']);
    assert.ok(!V.planFor(c, st, mem).argv.includes('--gpu-memory-utilization'), 'a discrete GPU keeps vLLM\'s own gate');
    // A model the list does not have, and an explicit pool under one person: refused with the reason.
    c.vllm.model = 'nope';
    assert.match(V.planFor(c, st, mem).reason, /is not in the vLLM list/);
    c.vllm.model = 'qwen3.6-35b-a3b'; c.vllm.kvCacheGib = 1; c.vllm.contextLength = 262144;
    assert.match(V.planFor(c, st, mem).reason, /less than one person's conversation needs/);
    // How a script runs: Windows through wsl.exe from farm\vllm's Windows path (a space in it), Linux with bash there.
    const dir = 'C:\\Users\\a b\\AppData\\Roaming\\LlmOnLan Farm\\farm\\vllm';
    const baseEnv = { PATH: 'p', ELECTRON_RUN_AS_NODE: '1', PYTHONHOME: 'h', LOL_PYTHON: 'x', PYTHONPATH: 'y' };
    const w = V.scriptCommand(c, 'serve.sh', { A: '1', B: 'x y' }, { platform: 'win32', distro: 'Ubuntu', dir, baseEnv });
    assert.deepEqual([w.cmd, w.args], ['wsl.exe', ['-d', 'Ubuntu', '--cd', dir, '-e', 'env', 'A=1', 'B=x y', 'bash', './serve.sh']]);
    assert.deepEqual(w.env, { PATH: 'p' }, 'the farm\'s Electron and Python variables stay out');
    assert.deepEqual(V.scriptCommand(c, 'stop.sh', {}, { platform: 'win32', distro: null, dir, baseEnv, args: ['install'] }).args, ['--cd', dir, '-e', 'env', 'bash', './stop.sh', 'install'], 'no distribution named: WSL\'s default');
    const l = V.scriptCommand(c, 'status.sh', { LOL_VLLM_ROOT: '/r' }, { platform: 'linux', dir: '/opt/farm/vllm', baseEnv });
    assert.deepEqual([l.cmd, l.args, l.cwd, l.env], ['bash', ['./status.sh'], '/opt/farm/vllm', { PATH: 'p', LOL_VLLM_ROOT: '/r' }]);
});

test('vLLM section: opened by a person before vLLM is set up, it checks this computer once; Serve with vLLM never switches to a vLLM not set up (the vLLM button\'s job before the sections, PRO 6000 2026-10-08)', async () => {
    const posts = [];
    const p = loadPanel({ fetch: async (url) => { posts.push(url); return { status: 200, json: async () => ({ ok: true }) }; } });
    const s = ollamaWithVllm({ probe: null });
    assert.ok(!engIsOpen(p(s), 'vllm'), 'closed while Ollama serves and nobody opened it');
    p.toggle('vllm', true);
    await new Promise((r) => setTimeout(r, 10));
    assert.deepEqual(posts.filter((u) => u !== '/lol/admin/state'), ['/lol/admin/vllm/check'], 'opening it checks this computer');
    assert.ok(engIsOpen(p(s), 'vllm'), 'and it stays open through the 5 s rebuild');
    p.toggle('vllm', false); p.toggle('vllm', true);
    await new Promise((r) => setTimeout(r, 10));
    assert.equal(posts.filter((u) => u === '/lol/admin/vllm/check').length, 1, 'once per page, never per open');
    // Serve with vLLM is off while the checklist blocks it; pressed anyway, it opens the section in view, never a switch.
    const q = loadPanel({ fetch: async (url) => { posts.push(url); return { status: 200, json: async () => ({ ok: true }) }; }, confirm: () => true });
    const notSet = ollamaWithVllm({ probe: { at: 1, oks: [], problems: ['vLLM is not installed on this computer yet: press Install vLLM.'], warnings: [], gpuTooSmall: false } });
    assert.ok(/data-serve="vllm" disabled/.test(q(notSet)), 'the button is off');
    assert.ok(engSection(q(notSet), 'vllm').includes('Not set up on this computer yet: the list above says what is missing.'));
    q.engineClick(notSet, 'vllm', { dataset: {} });
    assert.deepEqual(q.scrolled, ['eng-vllm'], 'brought into view');
    assert.ok(engIsOpen(q.el('#app').innerHTML, 'vllm'));
    assert.ok(!posts.includes('/lol/admin/backend'), 'no switch');
});

test('vLLM: a script missing from farm/vllm is said as such, before anything starts (the Farm app\'s update stopped half-way)', async () => {
    const r = await V.spawnScript({}, 'not-a-script.sh');   // resolved without a wsl.exe or a bash
    assert.equal(r.missing, 'not-a-script.sh');
    assert.match(r.error, /^A file of the farm is missing \(vllm\/not-a-script\.sh\): its last update did not finish\. Restart the farm/);
    for (const s of ['serve.sh', 'stop.sh', 'install.sh', 'status.sh']) {
        assert.ok(fs.existsSync(path.join(__dirname, '..', 'vllm', s)), `farm/vllm/${s} ships`);
    }
});

test('vLLM golden adoption: the take-over keeps the server production runs, read from serve.sh and lol-vllm.service themselves (§11.1-7)', () => {
    const running = { pgid: 401, port: 8100, minFreeGb: null, argv: serveShArgv('/home/ateliernum/lol-spike'), ready: true };
    assert.equal(running.argv.length, 23, 'serve.sh\'s ARGS block was read: the model and 22 words');
    const a = V.adoptable(takeOverConfig(), running, { unified: false, gpuName: PRO });
    assert.deepEqual(a, { ok: true, resolved: { kvGib: 50, maxNumSeqs: 128, seats: 48 }, diff: [] });
    // Automatic everywhere keeps it too (D9): the pool it holds is accepted, 67 people fit in it at 64k, the card's
    // measured 48 are the seats, and 48 seats ask for 128 at once.
    const auto = takeOverConfig();
    Object.assign(auto.vllm, { parallel: 'auto', kvCacheGib: 'auto' });
    assert.deepEqual(V.adoptable(auto, running, { gpuName: PRO }), { ok: true, resolved: { kvGib: 50, maxNumSeqs: 128, seats: 48 }, diff: [] });
    // An explicit setting that differs from the running server: not kept, and the diff says what.
    for (const [what, set, key] of [
        ['the pool', (v) => { v.kvCacheGib = 40; }, '--kv-cache-memory-bytes'],
        ['the context', (v) => { v.contextLength = 32768; }, '--max-model-len'],
        ['the model', (v) => { v.model = 'nemotron-3.5-lightning'; }, 'model'],
        ['the port', (v) => { v.port = 8101; }, 'port'],
        ['the seats', (v) => { v.parallel = 80; }, '--max-num-seqs'],
        ['the memory guard', (v) => { v.minFreeGb = 8; }, 'minFreeGb'],
    ]) {
        const c = takeOverConfig(); set(c.vllm);
        const r = V.adoptable(c, running, { gpuName: PRO });
        assert.equal(r.ok, false, what); assert.ok(r.diff.includes(key), `${what}: ${r.diff}`);
    }
    // The DGX Spark's unit: serve.sh's defaults plus the unit's overrides (the last value wins), its memory guard.
    const unit = fs.readFileSync(path.join(__dirname, '..', 'vllm', 'lol-vllm.service'), 'utf8');
    const extra = /^ExecStart=\S+ \S+serve\.sh (.*)$/m.exec(unit)[1].split(/\s+/);
    const floor = Number(/^Environment=LOL_VLLM_MIN_FREE_GB=(\d+)$/m.exec(unit)[1]);
    const spark = { pgid: 7, port: 8100, minFreeGb: floor, argv: [...serveShArgv('/home/me/lol-vllm'), ...extra], ready: true };
    const c = defaultConfig();
    Object.assign(c.vllm, { enabled: true, root: '/home/me/lol-vllm', contextLength: 65536, parallel: 8, kvCacheGib: 58 });
    assert.deepEqual(V.adoptable(c, spark, { unified: true, gpuName: 'NVIDIA GB10' }), { ok: true, resolved: { kvGib: 58, maxNumSeqs: 32, seats: 8 }, diff: [] });
    assert.ok(!V.adoptable(c, spark, { unified: false, gpuName: 'NVIDIA GB10' }).ok, 'its guard is not this farm\'s Automatic on a discrete GPU');
});

test('vLLM 0.35 and newer: --mamba-cache-mode leaves the command by the installed version, 0.33\'s command is unchanged (night n° 38)', () => {
    // The comparison tooOld uses too: three numbers, an rc counts as its release.
    for (const [v, min, below] of [['0.33.0', '0.35.0', true], ['0.34.0', '0.35.0', true], ['0.35.0', '0.35.0', false],
        ['0.36.0rc0', '0.35.0', false], ['0.36.0rc0', '0.36.0', false], ['1.0.0', '0.35.0', false]]) {
        assert.equal(V.versionBelow(v, min), below, `${v} < ${min}`);
    }
    const args = ['--kv-cache-dtype', 'fp8', '--mamba-cache-mode', 'align', '--reasoning-parser', 'qwen3'];
    for (const ver of [null, '0.33.0', '0.34.0']) assert.deepEqual(V.withoutDropped(args, ver), args, `kept at ${ver}`);
    for (const ver of ['0.35.0', '0.36.0rc0']) assert.deepEqual(V.withoutDropped(args, ver), ['--kv-cache-dtype', 'fp8', '--reasoning-parser', 'qwen3'], `dropped at ${ver}`);
    assert.deepEqual(V.withoutDropped(['--mamba-cache-mode=align', '--x'], '0.35.0'), ['--x'], 'the --flag=value form too');
    const two = { installs: [{ root: '/h/a', version: '0.33.0' }, { root: '/h/b', version: '0.36.0rc0' }] };
    assert.deepEqual([V.installedVersion(two, '/h/b'), V.installedVersion(two, '/h/c'), V.installedVersion(null, '/h/a')], ['0.36.0rc0', null, null]);
    // The whole launch: the built-in Qwen3.6 entry carries the flag; planFor reads the version this computer installed.
    const statusAt = (ver) => V.parseStatus(['home=/home/me', 'arch=x86_64', `gpu=${PRO}, 97887, 95272, 12.0`, 'mem_total_kb=98875528',
        'mem_available_kb=91993964', 'disk_free_kb=600000000', `install=/home/me/lol-vllm ${ver}`,
        'model=Qwen3.6-35B-A3B-NVFP4 22880000 vision=1 native=262144 partial=0'].join('\n'));
    const c = defaultConfig();
    Object.assign(c.vllm, { enabled: true, contextLength: 65536 });
    const mem = { unified: false, totalGib: 95.59, freeGib: 93.04 };
    const at = (ver) => V.planFor(c, statusAt(ver), mem).argv;
    assert.ok(at('0.33.0').includes('--mamba-cache-mode'), 'production\'s 0.33.0 keeps it');
    assert.deepEqual(at('0.34.0'), at('0.33.0'));
    assert.deepEqual(at('0.36.0rc0'), at('0.33.0').filter((w, i, a) => w !== '--mamba-cache-mode' && a[i - 1] !== '--mamba-cache-mode'), 'only the flag and its value leave');
    // A farm that restarts finds the vLLM it started: on 0.35+ that server runs without the flag, and is kept.
    const running = { pgid: 401, port: 8100, minFreeGb: null, argv: serveShArgv('/home/ateliernum/lol-spike'), ready: true };
    assert.ok(running.argv.includes('--mamba-cache-mode'));
    const newer = { ...running, argv: running.argv.filter((w, i, a) => w !== '--mamba-cache-mode' && a[i - 1] !== '--mamba-cache-mode') };
    assert.ok(V.adoptable(takeOverConfig(), running, { gpuName: PRO, vllmVersion: '0.33.0' }).ok, '0.33.0 with the flag: kept');
    assert.ok(V.adoptable(takeOverConfig(), newer, { gpuName: PRO, vllmVersion: '0.36.0rc0' }).ok, '0.36.0rc0 without it: kept');
    assert.deepEqual(V.adoptable(takeOverConfig(), newer, { gpuName: PRO }).diff, ['--mamba-cache-mode'], 'an unknown version expects the flag, as before');
    // up.js gives every adoption the installed version.
    const up = fs.readFileSync(path.join(__dirname, '..', 'src', 'commands', 'up.js'), 'utf8');
    const calls = up.match(/vllmMod\.adoptable\([^\n]*/g);
    assert.equal(calls.length, 3);
    for (const k of calls) assert.match(k, /vllmVersion: vllmMod\.installedVersion\(st, vllmTarget\.root\)/);
});

test('vLLM sizing: the pool, people per pool, Automatic seats and vLLM\'s own cap, on the measured boxes (§11.1-8, §6)', () => {
    const pro = { totalGib: 95.59, freeGib: 93.04, weightsGib: 20.37, ocrReserveGib: 9, marginPct: 8 };
    assert.equal(V.poolGib(pro).gib, 52, 'RTX PRO 6000, alone, document reading on');
    assert.equal(V.poolGib({ ...pro, freeGib: 49.5 }).gib, 8, 'with ComfyUI holding ~45 GB');
    assert.equal(V.poolGib({ ...pro, ocrReserveGib: 0 }).gib, 61, 'document reading off: +9');
    assert.equal(V.poolGib({ totalGib: 119.2, unified: true, memAvailableGib: 110, weightsGib: 20.37, ocrReserveGib: 9, marginPct: 8, minFreeGb: 8 }).gib, 59, 'DGX Spark');
    const capped = V.poolGib({ ...pro, cap: 7 });
    assert.deepEqual([capped.gib, capped.why.capped, capped.ok], [7, true, true], 'a small model gets what its seats can use');
    const short = V.poolGib({ ...pro, freeGib: 36, personGib: 0.75 });
    assert.equal(short.ok, false);
    assert.equal(short.reason, 'The GPU has 36 GB free. After the model (20 GB), document reading (9 GB) and a safety margin, 0 GB are left for conversations: less than one person\'s conversation needs (0.8 GB). Close what else uses the GPU, or lower the context per person.');
    assert.match(V.poolGib({ totalGib: 119.2, unified: true, memAvailableGib: 40, weightsGib: 20.37, ocrReserveGib: 9, marginPct: 8, minFreeGb: 8 }).reason, /^This computer has 40 GB of memory available\. After the model .*, the 8 GB kept so the computer cannot run out and a safety margin, 0 GB are left/);
    const lib = defaultConfig().vllm.library;
    const q38e = lib.find((e) => e.id === 'qwen3.8-27b-nvfp4');
    // Nemotron left the list on 2026-12-18 (it does not see pictures); its measurements still test the seats' rules ("< 8").
    const nemFx = { id: 'nemotron-3.5-lightning', label: 'Nemotron 3.5 Lightning 30B-A3B · NVFP4', catalog: 'nemotron-3.5-lightning-30b-a3b', measured: 'nemotron', args: ['--kv-cache-dtype', 'fp8'] };
    const q36 = V.facts(lib[0]);
    assert.deepEqual(q36, { kvBytesPerToken: 10240, stateBytes: 128778240, nativeCtx: 262144, draftGib: 0 });
    assert.equal(V.peopleFit(50, 65536, q36), 67, 'vLLM itself said 65.82x for this pool');
    assert.equal(V.peopleFit(8, 65536, q36), 10);
    assert.equal(V.facts({ ...lib[0], args: [] }).kvBytesPerToken, 20480, 'no fp8 flag: 16-bit context memory');
    // Qwen3.8 drafts with its MTP layer, 3 tokens (VLLM_DRAFT_PLAN): one more full-attention layer of the 16, and 3 more
    // pages of state a draft token; vLLM's own admission count fell 31 → 22 people at 32k on 50 GiB, 19 → 15 at 64k.
    // Its state in 16 bits (QWEN38_FP16_STATE_PLAN): B = the flags before 2026-11-21, G = the farm's.
    const without = (flag) => q38e.args.filter((a, i, all) => a !== flag && all[i - 1] !== flag);
    const q38B = V.facts({ ...q38e, args: without('--mamba-ssm-cache-dtype') });
    assert.deepEqual(q38B, { kvBytesPerToken: 34816, stateBytes: 770703360, nativeCtx: 262144, draftGib: 5.5 }, 'fp8_e4m3 is fp8, plus the MTP layer');
    const plain38 = V.facts({ ...q38e, args: without('--mamba-ssm-cache-dtype').filter((a, i, all) => a !== '--speculative-config' && all[i - 1] !== '--speculative-config') });
    assert.equal(plain38.kvBytesPerToken, 32768, 'without drafting: the catalog figure');
    assert.deepEqual([32768, 65536].map((c) => [V.peopleFit(50, c, plain38), V.peopleFit(50, c, q38B)]), [[38, 28], [21, 17]], 'drafting costs about what vLLM counted');
    const q38 = V.facts(q38e);
    assert.deepEqual(q38, { ...q38B, stateBytes: 770703360 / 2 }, 'float16: half the state charge, drafts included; the context memory unchanged');
    assert.equal(V.facts({ ...q38e, args: [...without('--mamba-ssm-cache-dtype'), '--mamba-ssm-cache-dtype', 'bfloat16'] }).stateBytes, 770703360 / 2);
    assert.equal(V.facts({ ...q38e, args: [...without('--mamba-ssm-cache-dtype'), '--mamba-ssm-cache-dtype', 'float32'] }).stateBytes, 770703360);
    // Against vLLM's own count on 50 GiB (2026-11-20, step 1.4): G/B 31.95/24.69 = 1.29 at 32k, 19.10/16.32 = 1.17 at
    // 64k. The farm's count rises a little less (never more) than vLLM's.
    for (const [c, vllmRatio] of [[32768, 31.95 / 24.69], [65536, 19.10 / 16.32]]) {
        const per = (f) => c * f.kvBytesPerToken + f.stateBytes;   // one person's whole conversation, unrounded
        const ratio = per(q38B) / per(q38);
        assert.ok(ratio > 1.1 && ratio <= vllmRatio && ratio > vllmRatio * 0.95, `${c}: ${ratio} against vLLM's ${vllmRatio}`);
    }
    assert.deepEqual([32768, 65536].map((c) => V.peopleFit(50, c, q38)), [35, 20]);
    assert.ok(q38e.args.includes('--speculative-config') && JSON.parse(V.flagMap(q38e.args)['--speculative-config']).draft_sample_method === 'probabilistic');
    assert.ok(!V.familyArgs('Qwen3.8-27B-AWQ').includes('--speculative-config'), 'another Qwen3.8 checkpoint may have no MTP layer: no drafting');
    assert.ok(!V.newLibraryEntry({ folder: 'Qwen3.8-27B-Uncensored' }, lib, []).entry.args.includes('--speculative-config'));
    assert.ok(V.newLibraryEntry({ repo: 'nvidia/Qwen3.8-27B-NVFP4' }, lib.filter((e) => e.id !== 'qwen3.8-27b-nvfp4'), []).entry.args.includes('--speculative-config'), 'the built-in added back by its name drafts again');
    assert.equal(V.peopleFit(50, 65536, V.facts({ id: 'x', catalog: null })), null, 'unknown model: unknown');
    assert.deepEqual([1, 8, 16, 17, 48, 64, 96, 200, 512].map(V.maxNumSeqsAuto), [32, 32, 32, 64, 128, 128, 256, 512, 512]);
    const seats = (e, gpu, ctx, fit = null) => V.seatsAuto(e, gpu, ctx, fit);
    assert.deepEqual([32768, 65536, 131072].map((x) => seats(lib[0], PRO, x).seats), [96, 48, 24], 'PRO 6000 + Qwen3.6');
    // 128k: vLLM 0.33.0's 24 of 2026-11-20 on a 50 GiB pool (docs/spike/explorer/measured-extra.json), in place of vLLM
    // 0.30.0's 32 on 58 GiB; the pool's own count still lowers it.
    assert.deepEqual(seats(lib[0], PRO, 131072, 37), { seats: 24, source: 'measured', label: '24' });
    assert.deepEqual(seats(lib[0], PRO, 131072, 20), { seats: 20, source: 'memory', label: '24' });
    assert.deepEqual([32768, 65536, 131072].map((x) => seats(lib[0], 'NVIDIA GB10', x).seats), [8, 8, 4], 'DGX Spark + Qwen3.6');
    assert.deepEqual(seats(nemFx, PRO, 65536), { seats: 16, source: 'measured', label: '16' }, 'Nemotron at 64k');
    assert.deepEqual(seats(nemFx, 'NVIDIA GB10', 65536), { seats: 4, source: 'measured', label: '< 8' }, '"< 8": half of it');
    // Qwen3.8 drafting with its state in 16 bits, everyone deep (2026-11-24, review L5/L7): 21 at 64k and 11 at 128k, in
    // place of vLLM 0.30.0's ≥ 24 and ≥ 12 measured without drafting; "≥ 21" counts as 21.
    assert.deepEqual(seats(q38e, PRO, 65536), { seats: 21, source: 'measured', label: '≥ 21' }, '"≥ 21": 21');
    assert.deepEqual(seats(q38e, PRO, 131072), { seats: 11, source: 'measured', label: '≥ 11' }, 'Qwen3.8 at 128k: 11');
    assert.deepEqual(seats(q38e, PRO, 32768, 35), { seats: 32, source: 'measured', label: '≥ 32' }, 'Qwen3.8 at 32k with its state in 16 bits (vLLM 0.33.0, 2026-11-20), in place of 0.30\'s 16');
    assert.equal(seats(lib[0], PRO, 8192).seats, 96, 'a smaller context counts on the nearest measured one above');
    assert.deepEqual(seats(lib[0], PRO, 65536, 10), { seats: 10, source: 'memory', label: '48' }, 'never more than the pool holds (8 GB → 10)');
    assert.deepEqual(seats(lib[0], PRO, 262144, 30), { seats: 16, source: 'memory', label: null }, 'past the measured contexts');
    assert.deepEqual(seats(lib[0], 'NVIDIA RTX PRO 6000 Blackwell Max-Q Workstation Edition', 65536), { seats: 4, source: 'default', label: null }, 'a Max-Q was not measured');
    assert.equal(seats(lib[0], 'NVIDIA GeForce RTX 5090', 65536, 9).seats, 9);
    assert.deepEqual(V.measuredFor(lib[0], PRO).at[65536], { every: '48', steady: '≥ 64' });
    assert.equal(V.measuredFor(lib[0], 'NVIDIA RTX A6000'), null);
});

test('vLLM flags compare as a map: order, --uds, repeats, JSON (§11.1-9)', () => {
    const a = V.flagMap(['/model', '--a', '1', '--b', '--uds', '/x.sock', '--c=z', '--override-generation-config', '{"max_new_tokens": 32768}']);
    assert.deepEqual(a, { '--a': '1', '--b': true, '--c': 'z', '--override-generation-config': { max_new_tokens: 32768 } });
    assert.deepEqual(V.flagMap(['--c', 'z', '--override-generation-config', '{"max_new_tokens":32768}', '--b', '--a', '1']), a, 'whatever the order and the JSON spacing');
    assert.equal(V.flagMap(['--kv', '1', '--kv', '2'])['--kv'], '2', 'the last value wins, as in vLLM');
    assert.equal(V.flagMap(['--n', '-1'])['--n'], '-1');
    // Beside a pool in bytes, --gpu-memory-utilization only gates the start: a server started with or without it is kept.
    assert.deepEqual(V.flagMap(['--kv-cache-memory-bytes', '8', '--gpu-memory-utilization', '0.01']), { '--kv-cache-memory-bytes': '8' });
    assert.equal(V.flagMap(['--gpu-memory-utilization', '0.5'])['--gpu-memory-utilization'], '0.5', 'without one it sizes the pool');
});

test('vLLM decisions: at boot, when it stops answering, and an orphan left by a crash (§11.1-10)', () => {
    const run = (ready) => ({ pgid: 9, ready });
    assert.deepEqual(V.bootDecision({ supported: { ok: false, why: 'mac' } }), { action: 'unavailable', reason: V.UNSUPPORTED });
    assert.deepEqual(V.bootDecision({ problems: ['vLLM is not installed on this computer yet: press Install vLLM.', 'x'] }), { action: 'unavailable', reason: 'vLLM is not installed on this computer yet: press Install vLLM.' });
    assert.equal(V.bootDecision({ running: run(true), adopt: { ok: true } }).action, 'adopt');
    assert.equal(V.bootDecision({ running: run(false), adopt: { ok: true } }).action, 'wait', 'a farm crash in the middle of a start');
    assert.equal(V.bootDecision({ running: run(true), adopt: { ok: false } }).action, 'restart');
    assert.equal(V.bootDecision({}).action, 'start');
    // A server that runs with these settings is kept whatever the check says (review 2026-10-07: one nvidia-smi
    // miss sent the farm to Ollama beside a live 75 GB vLLM); one that runs otherwise is unavailable, as before.
    const miss = ['Ubuntu cannot see the GPU. Install the latest NVIDIA driver for Windows (it also serves WSL), restart the computer, then press Check again.'];
    assert.equal(V.bootDecision({ problems: miss, running: run(true), adopt: { ok: true } }).action, 'adopt');
    assert.equal(V.bootDecision({ problems: miss, running: run(false), adopt: { ok: true } }).action, 'wait');
    assert.deepEqual(V.bootDecision({ problems: miss, running: run(true), adopt: { ok: false } }), { action: 'unavailable', reason: miss[0] });
    // WSL gave no answer at all (a slow log on, review 2026-10-07): the start is queued and checks again once the farm
    // is up, instead of Ollama for the whole run; an answer that says what is missing still serves with Ollama.
    const late = ['WSL did not answer. Restart the computer, then press Check again.'];
    assert.deepEqual(V.bootDecision({ problems: late, noAnswer: true }), { action: 'start', reason: null });
    assert.equal(V.bootDecision({ supported: { ok: false }, noAnswer: true }).action, 'unavailable');
    assert.equal(V.unanswered({ st: null, stError: 'timeout' }), true);
    assert.equal(V.unanswered({ st: null, wsl: { error: 'timeout' } }), true);
    assert.equal(V.unanswered({ st: null, wsl: { error: 'no-wsl' } }), false, 'an answer: WSL is missing');
    assert.equal(V.unanswered({ st: null, wsl: { list: [{ name: 'Ubuntu', version: 1 }] } }), false, 'an answer: WSL 1');
    assert.equal(V.unanswered({ st: { running: null } }), false);
    // `wsl -l -v` (runCmd's result): "no distribution" only when WSL says so (English and French as wsl.exe 2.x prints
    // them, or its error code); any other failure without a list is no answer, so a WSL service not ready yet at a
    // slow log on queues the start instead of Ollama serving for the whole run (verifier, 2026-10-08).
    const wsl = (out, code = 1, err = '') => V.wslAnswer({ code, out, err, timedOut: false, error: null });
    const noDistroEn = "Windows Subsystem for Linux has no installed distributions.\nYou can resolve this by installing a distribution with the instructions below:\n\nUse 'wsl.exe --list --online' to list available distributions\nand 'wsl.exe --install <Distro>' to install.\n";
    assert.deepEqual(wsl(noDistroEn), { error: 'no-distro' });
    assert.deepEqual(wsl('Sous-système Windows pour Linux n’a aucune distribution installée.\n'), { error: 'no-distro' });
    assert.deepEqual(wsl('Für das Windows-Subsystem für Linux sind keine Distributionen installiert.\nFehlercode: Wsl/WSL_E_DEFAULT_DISTRO_NOT_FOUND\n'), { error: 'no-distro' }, 'any language: the error code');
    assert.deepEqual(wsl('Windows Subsystem for Linux is not installed.\n'), { error: 'no-wsl' });
    // French Windows' own sentence (C:\Windows\System32\fr-FR\KernelBase.dll.mui), with its typographic apostrophes:
    // read as "no answer" it sent a PC without WSL to "restart the computer", which never helps.
    assert.deepEqual(wsl('Le Sous-système Windows pour Linux n’est pas installé. Vous pouvez effectuer l’installation en exécutant « wsl.exe --install ».\n'), { error: 'no-wsl' });
    for (const out of ['Catastrophic failure\nError code: Wsl/Service/E_UNEXPECTED\n', 'Le service ne peut pas être démarré.\n', '', 'Il n’existe aucune distribution avec le nom fourni.\n']) {
        const a = wsl(out);
        assert.deepEqual(a, { error: 'timeout' }, JSON.stringify(out));
        assert.equal(V.unanswered({ st: null, wsl: a }), true, 'no answer: the start is queued');
    }
    assert.deepEqual(V.wslAnswer({ code: null, out: '', err: '', timedOut: true, error: 'timeout' }), { error: 'timeout' });
    assert.deepEqual(V.wslAnswer({ code: null, out: '', err: '', timedOut: false, error: 'ENOENT' }), { error: 'no-wsl' });
    assert.equal(wsl('  NAME      STATE           VERSION\n* Ubuntu    Running         2\n', 0)[0].name, 'Ubuntu');
    // The plan says the same rule (§5, boot step 0c-ter b).
    // The plan is archived (docs/archive/plans/, 2026-11-05). A farm-only copy (the Farm app ships farm/ alone) has no
    // docs/ at all and skips; a repo that has docs/ but not the plan fails, so a move cannot switch this check off.
    const plan = path.join(__dirname, '..', '..', 'docs', 'archive', 'plans', 'VLLM_MANAGED_PLAN.md');
    if (fs.existsSync(path.join(__dirname, '..', '..', 'docs'))) {
        assert.ok(fs.existsSync(plan), 'VLLM_MANAGED_PLAN.md moved: update this path');
        const step = fs.readFileSync(plan, 'utf8').split('Boot, step 0c-ter')[1].split('\n- c)')[0];
        assert.ok(!/on timeout or error → unavailable/.test(step) && /the start is queued/.test(step) && /too small[^.]*is an answer/.test(step), step);
    }
    // A start that finds a vLLM running from its root keeps it when it runs with these settings, is ready and
    // answers; a hung one or one whose port is dead is started again (review 2026-10-07).
    assert.equal(V.keepRunning({ running: run(true), adopt: { ok: true }, answers: true }), true);
    assert.equal(V.keepRunning({ running: run(false), adopt: { ok: true }, answers: true }), false, 'not ready: hung');
    assert.equal(V.keepRunning({ running: run(true), adopt: { ok: true }, answers: false }), false, 'its port is dead');
    assert.equal(V.keepRunning({ running: run(true), adopt: { ok: false }, answers: true }), false, 'other settings');
    assert.equal(V.keepRunning({}), false);
    const upSrc = fs.readFileSync(path.join(__dirname, '..', 'src', 'commands', 'up.js'), 'utf8');
    assert.ok(upSrc.includes("const d = vllmMod.bootDecision({ supported: vllmSup, problems: pr.problems, running, adopt, noAnswer });"), 'the boot asks it');
    assert.ok(upSrc.includes('const noAnswer = vllmMod.unanswered(vllmProbe) && !pr.gpuTooSmall;'), 'a GPU too small (seen by Windows before WSL) is an answer: Ollama at once, no queued start');
    assert.ok(upSrc.includes("if (vllmMod.keepRunning({ running: st.running, adopt: a, answers: await vllmAlive(3000) })) {"), 'and a start');
    const now = 1e9;
    assert.equal(V.downDecision({ guard: true, lastRestartAt: now - 1000, now }), 'guard', 'the memory guard\'s stop is never undone');
    assert.equal(V.downDecision({ running: true, ready: true, portAnswers: true, now }), 'none', 'slow, but it answers');
    assert.equal(V.downDecision({ running: true, ready: true, portAnswers: false, now }), 'restart', 'the socket answers, the port does not: the relay died');
    assert.equal(V.downDecision({ running: true, ready: false, portAnswers: false, now }), 'restart', 'hung');
    assert.equal(V.downDecision({ now }), 'restart');
    assert.equal(V.downDecision({ lastRestartAt: now - 4 * 60e3, now }), 'fallback', 'a second time within 5 minutes');
    assert.equal(V.downDecision({ lastRestartAt: now - 6 * 60e3, now }), 'restart');
    const st = (managed) => ({ running: { pgid: 9 }, managed });
    assert.deepEqual(['ollama', 'llamacpp', 'external', 'vllm'].map((e) => V.isOrphan(e, st(true))), [true, true, true, false], 'the farm\'s own vLLM beside another engine: stop it');
    assert.equal(V.isOrphan('ollama', st(false)), false, 'no marker: someone else\'s, left alone');
    assert.equal(V.isOrphan('ollama', { running: null, managed: true }), false);
});

test('vLLM start phases, read from its real log (vLLM 0.30, 2026-10-07 17:45-17:47) with its carriage-return bars (§11.1-11)', () => {
    const log = fs.readFileSync(path.join(FIX, 'vllm-start.log'), 'utf8');
    assert.ok(/Capturing CUDA graphs[^\n]*\r[^\n]*Capturing CUDA graphs/.test(log), 'the fixture keeps vLLM\'s \\r updates inside one line');
    const end = V.startPhase(log);
    assert.deepEqual([end.key, end.poolTokens, end.peopleFit, end.weightsGib], ['ready', 4313303, 65, 20.37]);
    // As the farm reads it: new bytes at a time, the last result carried along.
    let s = null; const keys = []; const pct = new Set(); const texts = new Set();
    for (const chunk of log.split('\n')) {
        s = V.startPhase(`${chunk}\n`, s);
        if (keys[keys.length - 1] !== s.key) keys.push(s.key);
        if (s.key === 'weights') { pct.add(s.percent); texts.add(s.text); }
    }
    assert.deepEqual(keys, ['starting', 'reading', 'weights', 'kernels', 'graphs', 'almost', 'ready']);
    assert.ok([33, 67, 100].every((p) => pct.has(p)), [...pct].join());
    assert.ok(texts.has('loading the model weights (2 of 3)'));
    s = V.startPhase('[serve] 2026-10-07T18:00:00+02:00 vLLM exited (status 1); the relay and the watchdog are stopped.\n', s);
    assert.deepEqual([s.key, s.status, s.text], ['exited', 1, 'stopped']);
    s = V.startPhase('[serve] 2026-10-07T18:01:00+02:00 host=x pgid=77 port=8100 model=/m daemon=1 min_free_gb=off\n', s);
    assert.deepEqual([s.key, s.poolTokens], ['starting', null], 'a new start begins again');
    // serve.sh moves a log over 50 MB aside at a start: a file smaller than the saved offset is read from 0.
    assert.equal(V.logOffset(100, 5000), 0);
    assert.equal(V.logOffset(6000, 5000), 5000);
});

test('vLLM start: a server of its own is ready once serve.sh logged it so, never because something answers on its port (review 2026-10-07)', async () => {
    const { EventEmitter } = require('events');
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'lol-wait-'));
    try {
        fs.mkdirSync(path.join(dir, 'logs'));
        const log = path.join(dir, 'logs', 'vllm.log');
        // readLog reads <root>/logs/vllm.log of a Linux target; on Windows a root written /Users/… is on this drive.
        const t = { platform: 'linux', root: process.platform === 'win32' ? dir.replace(/^[A-Za-z]:/, '').replace(/\\/g, '/') : dir, port: 1 };
        fs.writeFileSync(log, '[serve] 2026-10-07T23:00:00+02:00 host=x pgid=77 port=8100 model=/m daemon=1 min_free_gb=off\n');
        // Another program answers on the port from the first poll; this start's own server never says it is ready.
        let asked = 0;
        const r = await V.waitReady(t, { child: new EventEmitter(), alive: async () => true, isReady: async () => { asked++; return false; }, pollMs: 20, stallMs: 300 });
        assert.deepEqual([r.ok, r.code, r.phase.key, asked], [false, 'stall', 'starting', 1], 'never ready on the port alone; status.sh asked, at most every 30 s');
        // status.sh says this root's own server is ready: it is.
        assert.equal((await V.waitReady(t, { child: new EventEmitter(), alive: async () => true, isReady: async () => true, pollMs: 20, stallMs: 300 })).ok, true);
        // serve.sh logged it ready: it is, with no question to status.sh.
        fs.appendFileSync(log, '[serve] 2026-10-07T23:01:40+02:00 ready: http://127.0.0.1:8100/v1\n');
        const r2 = await V.waitReady(t, { child: new EventEmitter(), alive: async () => true, isReady: async () => { throw new Error('not asked'); }, pollMs: 20, stallMs: 300 });
        assert.deepEqual([r2.ok, r2.phase.key], [true, 'ready']);
        // Ready in the log but the port does not answer (the relay died): not ready.
        assert.equal((await V.waitReady(t, { child: new EventEmitter(), alive: async () => false, pollMs: 20, stallMs: 200 })).ok, false);
        // A start found running at boot (no child, its settings read by status.sh after): the port answering is enough.
        fs.writeFileSync(log, '');
        assert.equal((await V.waitReady(t, { alive: async () => true, pollMs: 20, stallMs: 300 })).ok, true);
    } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});

test('vLLM start failures, in plain words (§11.1-12, §7.5)', () => {
    const ctx = { root: '/home/me/lol-vllm', port: 8100, label: 'Qwen3.6 35B-A3B · NVFP4', otherGpuGb: 45.2 };
    const say = (code, lines) => V.explainFailure(code, lines, ctx);
    assert.equal(say(3, ['[guard] 2026-10-07T18:00:00+02:00 5 GB of memory available, under LOL_VLLM_MIN_FREE_GB=8: stopping vLLM']),
        'vLLM was stopped because this computer was running out of memory (5 GB left; it stops below 8 GB, before the GPU gets stuck at a slow speed). Close what is using the memory, then press Start vLLM.');
    assert.match(say(3, []), /^vLLM was stopped because this computer was running out of memory\. Close/);
    assert.equal(say(1, ['(EngineCore pid=7) torch.OutOfMemoryError: CUDA out of memory. Tried to allocate 2.00 GiB']),
        'vLLM ran out of GPU memory while starting. Lower GPU memory for conversations or the context, or close other programs using the GPU (they use 45 GB now).');
    assert.match(say(1, ['ValueError: No available memory for the cache blocks.']), /ran out of GPU memory/);
    assert.equal(say(1, ['[serve] x A server from /home/me/lol-vllm is already running (process group 401): stop it first with stop.sh.']),
        'A vLLM from /home/me/lol-vllm is already running but does not answer. Press Stop vLLM, then Start vLLM.');
    assert.equal(say(1, ['[serve] x The relay could not listen on 127.0.0.1:8100 (is the port in use?).']),
        'Another program uses port 8100, maybe a vLLM started outside the farm. Stop it, then press Start vLLM.');
    assert.equal(say(1, ['[serve] x No vLLM in /home/me/lol-vllm/.venv: run install.sh first, or set LOL_VLLM_ROOT.']), 'vLLM is not installed in /home/me/lol-vllm. Press Install vLLM.');
    assert.equal(say(1, ['ValueError: Model architectures [\'Foo\'] failed to be inspected.']), 'This vLLM version cannot load Qwen3.6 35B-A3B · NVFP4. Pick another model.');
    assert.equal(say('stall', []), 'vLLM stopped making progress for 10 minutes. Show the log for details.');
    assert.equal(say('cap', []), 'vLLM was still not ready after 30 minutes. Show the log for details.');
    assert.equal(say(1, ['(APIServer pid=5) INFO a', '(EngineCore pid=6) ERROR 10-07 17:46:07 [core.py:12] EngineCore failed to start.', 'Traceback (most recent call last):', '  File "x.py"', 'RuntimeError: CUDA error: no kernel image is available']),
        'vLLM stopped while starting. Its last error: RuntimeError: CUDA error: no kernel image is available');
    assert.equal(say(1, ['(EngineCore pid=6) ERROR 10-07 17:46:07 [core.py:12] EngineCore failed to start.']), 'vLLM stopped while starting. Its last error: EngineCore failed to start.');
    assert.equal(say(1, ['INFO nothing useful']), 'vLLM stopped while starting (status 1). Show the log for details.');
    // vLLM's start gate, as the Spark's log said it on 2026-12-01 (UNIFIED_UTIL): said in plain words, not the
    // "See root cause above" line printed after it.
    const gate = 'ValueError: Free memory on device cuda:0 (99.0/121.69 GiB) on startup is less than desired GPU memory utilization (0.92, 111.95 GiB). Decrease GPU memory utilization or reduce GPU memory used by other processes.';
    assert.equal(say(1, [`(EngineCore pid=1857482) ERROR 12-01 11:30:29 [core.py:1584] ${gate}`, gate, 'RuntimeError: Engine core initialization failed. See root cause above. Failed core proc(s): {}']),
        'vLLM refused to start: it wants 112 GB of the GPU\'s 122 GB free before it begins (--gpu-memory-utilization 0.92), and 99 GB were. Close other programs using the GPU (they use 45 GB now), then press Start vLLM.');
    assert.equal(say(1, ['RuntimeError: CUDA error: no kernel image is available', 'RuntimeError: Engine core initialization failed. See root cause above. Failed core proc(s): {}']),
        'vLLM stopped while starting. Its last error: RuntimeError: CUDA error: no kernel image is available');
});

test('vLLM on this computer: the checklist, every blocking sentence, and the disk that counts (§11.1-13, §7.2)', () => {
    const c = defaultConfig();
    const status = (lines) => V.parseStatus(['home=/home/me', 'arch=x86_64', 'curl=/usr/bin/curl', 'cc=/usr/bin/gcc', `gpu=${PRO}, 97887, 95000, 12.0`,
        'mem_total_kb=98875528', 'mem_available_kb=91993964', 'disk_free_kb=600000000', 'install=/home/me/lol-vllm 0.30.0',
        'model=Qwen3.6-35B-A3B-NVFP4 22880000 vision=1 native=262144 partial=0', ...lines].join('\n'));
    const ubuntu = { list: [{ name: 'Ubuntu', state: 'Running', version: 2, isDefault: true }] };
    const win = (over = {}) => ({ platform: 'win32', arch: 'x64', wsl: ubuntu, st: status([]), hostDiskFreeGb: 500, hostDrive: 'C', ...over });
    const lin = (over = {}) => ({ platform: 'linux', arch: 'x64', st: status([]), ...over });
    const P = (probe, cfg = c) => V.problemsFrom(probe, cfg);
    let r = P(win());
    assert.deepEqual(r.problems, []);
    assert.deepEqual(r.oks, ['WSL is installed, with Ubuntu on WSL 2.', `Ubuntu sees the GPU: ${PRO} (96 GB).`, 'Found an existing vLLM in /home/me/lol-vllm: the farm will use it.', '500 GB free for vLLM and its models.']);
    assert.deepEqual(P({ platform: 'darwin', arch: 'arm64' }).problems, [V.UNSUPPORTED]);
    // A script missing from farm/vllm (the Farm app's update stopped half-way, PRO 6000, 2026-10-08): said as such,
    // never "WSL did not answer … restart the computer", and not counted as no answer (which would queue the start).
    const missingProbe = win({ st: null, missing: true, stError: 'A file of the farm is missing (vllm/status.sh): its last update did not finish. Restart the farm to complete it (in the Farm app: Quit, then open it again).' });
    assert.deepEqual(P(missingProbe).problems, [missingProbe.stError]);
    assert.equal(V.unanswered(missingProbe), false);
    assert.match(P(win({ wsl: { error: 'no-wsl' } })).problems[0], /^WSL is not installed\. .*run {2}wsl --install -d Ubuntu , and restart the computer/);
    assert.equal(P(win({ wsl: { error: 'timeout' } })).problems[0], 'WSL did not answer. Restart the computer, then press Check again.');
    assert.equal(P(win({ st: null })).problems[0], 'WSL did not answer. Restart the computer, then press Check again.', 'status.sh timed out');
    assert.match(P(win({ wsl: { list: [] } })).problems[0], /^WSL has no Ubuntu yet\./);
    assert.equal(P(win({ wsl: { list: [{ name: 'Ubuntu', version: 1, isDefault: true }] } })).problems[0], 'Ubuntu runs on WSL 1, which cannot use the GPU. In PowerShell, run  wsl --set-version Ubuntu 2  (a few minutes), then press Check again.');
    r = P(win({ wsl: { list: [{ name: 'docker-desktop', version: 2, isDefault: true }, { name: 'Ubuntu-24.04', version: 2, isDefault: false }] } }));
    assert.equal(r.oks[0], 'WSL is installed, with Ubuntu-24.04 on WSL 2.', 'Docker Desktop\'s default distribution is skipped');
    const noGpu = V.parseStatus('home=/home/me\narch=x86_64\ncurl=/usr/bin/curl\n');
    assert.equal(P(win({ st: noGpu })).problems[0], 'Ubuntu cannot see the GPU. Install the latest NVIDIA driver for Windows (it also serves WSL), restart the computer, then press Check again.');
    const NO_NVIDIA = 'No NVIDIA GPU was found on this computer (nvidia-smi does not answer). vLLM needs one: if this computer has one, install its latest NVIDIA driver, restart the computer, then press Check again; if not, llama.cpp or Ollama is the engine for it.';
    assert.equal(P(lin({ st: noGpu })).problems[0], NO_NVIDIA);
    // On Windows, what Windows itself sees comes first (review 2026-10-07: a PC with no NVIDIA GPU was told to install
    // WSL, then the NVIDIA driver): no NVIDIA GPU, where WSL cannot contradict it...
    const amd = { name: null, gb: null };
    assert.deepEqual(P(win({ hostGpu: amd, wsl: { error: 'no-wsl' }, st: null })).problems, [NO_NVIDIA]);
    assert.deepEqual(P(win({ hostGpu: amd, st: noGpu })).problems, [NO_NVIDIA], 'WSL sees none either');
    // ...but not where it can: a slow nvidia-smi at log on reads the same, and WSL saw the GPU, or did not answer.
    assert.deepEqual(P(win({ hostGpu: amd })).problems, []);
    assert.equal(P(win({ hostGpu: amd, wsl: { error: 'timeout' }, st: null })).problems[0], 'WSL did not answer. Restart the computer, then press Check again.');
    assert.equal(P(lin({ st: { ...status([]), arch: 'armv7l' } })).problems[0], 'vLLM needs a 64-bit Intel, AMD or ARM processor.');
    assert.ok(P(lin({ st: { ...status([]), curl: null } })).problems.includes('curl is missing. In a terminal, run  sudo apt install curl , then press Check again.'));
    assert.ok(P(win({ st: { ...status([]), curl: null } })).problems.includes('curl is missing. Open Ubuntu from the Start menu, run  sudo apt install curl , then press Check again.'), 'Windows: where to type it');
    // vLLM compiles its GPU launcher with the system's C compiler at a start: a fresh Ubuntu in WSL has none (review
    // 2026-10-07: Triton refuses with "Failed to find C compiler", a Python error nobody can act on).
    assert.equal(V.parseStatus('cc=/usr/bin/gcc\n').cc, '/usr/bin/gcc');
    assert.equal(V.parseStatus('cc=\n').cc, null);
    assert.ok(P(win({ st: { ...status([]), cc: null } })).problems.includes('vLLM needs a C compiler to prepare the GPU, and this Ubuntu has none. Open Ubuntu from the Start menu, run  sudo apt install build-essential , then press Check again.'));
    assert.ok(P(lin({ st: { ...status([]), cc: null } })).problems.includes('vLLM needs a C compiler to prepare the GPU, and this computer has none. In a terminal, run  sudo apt install build-essential , then press Check again.'));
    assert.equal(P(lin()).gpuTooSmall, false);
    // The studio's smaller cards (owner 2026-10-07: Windows with RTX cards first): no model of the list fits an RTX
    // 4070 (12 GB), with or without document reading's share, nor a 4080 (16 GB) or 4090 (24 GB) beside it; the panel
    // says so and offers nothing. The smallest is Gemma 4 12B since 2026-10-09 (9.25 GiB of weights).
    const card = (name, mib, cap) => V.parseStatus(['home=/home/me', 'arch=x86_64', 'curl=/usr/bin/curl', 'cc=/usr/bin/gcc', `gpu=${name}, ${mib}, ${mib - 1000}, ${cap}`].join('\n'));
    const small = card('NVIDIA GeForce RTX 4070', 12282, 8.9);
    r = P(lin({ st: small }));
    assert.deepEqual(r.problems.filter((x) => /too little/.test(x)), ['This GPU has 12 GB: too little for any model in the vLLM list (the smallest needs about 26 GB, with 9 GB kept for document reading). llama.cpp or Ollama is the engine for this card.']);
    assert.equal(r.gpuTooSmall, true, 'nothing to install for: no Install button');
    assert.deepEqual(r.warnings, [], 'too small says it all: no "older card" warning beside it');
    const noOcr = { ...c, ocr: { ...c.ocr, enabled: false } };
    assert.ok(P(lin({ st: card('NVIDIA GeForce RTX 4070', 12282, 8.9) }), noOcr).problems.includes('This GPU has 12 GB: too little for any model in the vLLM list (the smallest needs about 16 GB). llama.cpp or Ollama is the engine for this card.'));
    // A 24 GB card: not beside document reading's share, which is said; without it Gemma 4 12B fits (the old rule,
    // weights + 6 GB, let a 24 GB card through for the 20 GiB models, and its start failed).
    r = P(lin({ st: card('NVIDIA GeForce RTX 4090', 24564, 8.9) }));
    assert.ok(r.problems.includes('This GPU has 24 GB: too little for any model in the vLLM list (the smallest needs about 26 GB, with 9 GB kept for document reading). llama.cpp or Ollama is the engine for this card. Turning document reading off would make room for one.'), r.problems.join('|'));
    assert.equal(P(lin({ st: card('NVIDIA GeForce RTX 4090', 24564, 8.9) }), noOcr).gpuTooSmall, false);
    assert.equal(P(lin({ st: card('NVIDIA GeForce RTX 4080', 16376, 8.9) })).gpuTooSmall, true, 'a 4080 beside document reading: no');
    // A 32 GB card fits beside document reading now.
    assert.equal(P(lin({ st: card('NVIDIA GeForce RTX 5090', 32607, 12.0) })).gpuTooSmall, false);
    assert.deepEqual(P(lin({ st: card('NVIDIA A100-SXM4-80GB', 81920, 8.0) })).warnings, ['This GPU is older than the cards these models were measured on (RTX PRO 6000, DGX Spark): they may not load. If a start fails, llama.cpp is the engine for this card.']);
    // On Windows the size Windows sees is said before anything about WSL, which would be installed for nothing.
    r = P(win({ hostGpu: { name: 'NVIDIA GeForce RTX 4070', gb: 12 }, wsl: { error: 'no-wsl' }, st: null }));
    assert.deepEqual(r.problems, ['This GPU has 12 GB: too little for any model in the vLLM list (the smallest needs about 26 GB, with 9 GB kept for document reading). llama.cpp or Ollama is the engine for this card.']);
    assert.equal(r.gpuTooSmall, true);
    assert.equal(P(win({ hostGpu: { name: PRO, gb: 96 } })).problems.length, 0, 'a PRO 6000 fits');
    assert.deepEqual(V.gpuFit(c, 12), { fits: false, needGib: (9.25 + 4 + 1 + 9) / 0.92, ocrGib: 9, fitsWithoutOcr: false });
    assert.equal(V.gpuFit(c, 119, { unified: true }).fits, true, 'a DGX Spark, its memory guard included');
    assert.equal(V.gpuFit(c, 0), null);
    // A model added by its name has no size until it is downloaded: left out of the smallest, not counted as 0 GB,
    // which made a 16 GB card "fit" (verifier, 2026-10-08). With no size known at all, nothing is said.
    const byRepo = V.newLibraryEntry({ repo: 'org/Tiny-Model' }, c.vllm.library).entry;
    assert.equal(byRepo.sizeGb, null);
    const withRepo = { ...c, vllm: { ...c.vllm, library: [...c.vllm.library, byRepo] } };
    assert.deepEqual(V.gpuFit(withRepo, 16), V.gpuFit(c, 16));
    assert.equal(V.gpuFit(withRepo, 16).fits, false);
    assert.equal(P(win({ hostGpu: { name: 'NVIDIA GeForce RTX 4080', gb: 16 } }), withRepo).gpuTooSmall, true, 'still too small for the 4080');
    assert.equal(V.gpuFit({ ...c, vllm: { ...c.vllm, library: [byRepo] } }, 16), null, 'unknown, not "fits"');
    // Windows' nvidia-smi can be slow at log on: a GPU it missed at boot is read again at each check, and the
    // checklist (and the vLLM button) correct themselves.
    assert.deepEqual(V.hostGpuOf({ gpu: 'Unknown GPU', vramGb: 0 }), { name: null, gb: null });
    const host = V.hostGpuOf({ gpu: 'Unknown GPU', vramGb: 0 });
    const late4080 = win({ hostGpu: host, wsl: { error: 'no-wsl' }, st: null });
    assert.match(P(late4080).problems[0], /^No NVIDIA GPU was found/);
    Object.assign(host, V.hostGpuOf({ gpu: 'NVIDIA GeForce RTX 4080', vramGb: 16 }));
    assert.match(P(late4080).problems[0], /^This GPU has 16 GB: too little/, 'the same check, once nvidia-smi answered');
    const upSrc = fs.readFileSync(path.join(__dirname, '..', 'src', 'commands', 'up.js'), 'utf8');
    const check = upSrc.split('async function checkVllm() {')[1].split('\n    }')[0];
    assert.ok(check.includes('if (!hostGpu.name) Object.assign(hostGpu, vllmMod.hostGpuOf(await detectHardware()));'), 'checkVllm (Check again, a start) reads it again');
    assert.ok(upSrc.includes('const hostGpu = vllmMod.hostGpuOf(hw);'));
    const spark = V.parseStatus(['home=/home/me', 'arch=aarch64', 'curl=/usr/bin/curl', 'gpu=NVIDIA GB10, [N/A], [N/A], 12.1', 'mem_total_kb=124991588', 'mem_available_kb=115343360', 'disk_free_kb=3000000000', 'install=/home/me/lol-vllm 0.29.0'].join('\n'));
    r = P(lin({ st: spark }), { ...c, vllm: { ...c.vllm, root: '~/lol-vllm' } });
    assert.ok(r.oks.includes('GPU: NVIDIA GB10 (119 GB shared with the system).') && r.oks.includes('vLLM 0.29.0 is installed (in /home/me/lol-vllm).'), r.oks.join('|'));
    assert.ok(r.warnings.includes('vLLM 0.29.0 is installed; this farm was tested with 0.33.0.'));
    assert.ok(r.problems.includes('Qwen3.6 35B-A3B · NVFP4 is not downloaded yet: press Download next to it.'));
    // Before vLLM is installed the list has no Download button: Install vLLM brings the model (PRO 6000, 2026-10-08).
    const bare = V.parseStatus(['home=/home/me', 'arch=x86_64', 'curl=/usr/bin/curl', 'cc=/usr/bin/cc', `gpu=${PRO}, 97887, 90000, 12.0`, 'mem_total_kb=1', 'mem_available_kb=1', 'disk_free_kb=3000000000'].join('\n'));
    r = P(lin({ st: bare }));
    assert.ok(r.problems.includes('vLLM is not installed on this computer yet: press Install vLLM.'), r.problems.join('|'));
    assert.ok(r.problems.includes('Qwen3.6 35B-A3B · NVFP4 is not downloaded yet: Install vLLM downloads it too.'), r.problems.join('|'));
    assert.ok(!r.problems.some((p) => /press Download next to it/.test(p)));
    const partly = status(['installing=88']);
    partly.models = V.parseStatus('model=Qwen3.6-35B-A3B-NVFP4 2000000 vision=0 native= partial=1').models;
    r = P(lin({ st: partly }));
    assert.ok(r.problems.includes('Qwen3.6 35B-A3B · NVFP4 is only partly downloaded: press Download to finish it.') && r.problems.includes('A download started earlier is still running. Wait for it, or stop it here.'), r.problems.join('|'));
    r = P(lin({ st: { ...status([]), installs: [] } }));
    assert.ok(r.problems.includes('vLLM is not installed on this computer yet: press Install vLLM.'));
    // Disk: on Windows the smaller of WSL's own virtual disk and the Windows drive that holds it.
    const fresh = { ...status([]), installs: [], models: [] };
    r = P(win({ st: fresh, hostDiskFreeGb: 20 }));
    assert.ok(r.problems.includes('Not enough free disk: vLLM and Qwen3.6 35B-A3B · NVFP4 need about 33 GB, and 20 GB are free. Ubuntu\'s disk lives on drive C:. Free some space, then press Check again.'), r.problems.join('|'));
    assert.ok(!P(win({ st: fresh, hostDiskFreeGb: 40 })).problems.some((x) => x.startsWith('Not enough free disk')));
    assert.ok(P(lin({ st: { ...fresh, diskFreeGb: 30 } })).problems.some((x) => x.startsWith('Not enough free disk: vLLM and')));
    // A download or an install checks the disk before it fills it, and leaves 10 GB free beside it (review
    // 2026-10-07: WSL's disk grows on drive C: and never gives the space back).
    const nem = c.vllm.library.find((e) => e.id === 'qwen3.8-27b-nvfp4');
    const dl = (over) => V.diskCheck(win(over), nem, { keepGb: 10, button: 'Download', distro: 'Ubuntu' });
    assert.deepEqual(dl({ hostDiskFreeGb: 28 }), { need: 21.9, free: 28, problem: 'Not enough free disk: Qwen3.8 27B · NVFP4 needs about 22 GB, and 28 GB are free (the farm leaves 10 GB free beside it). Ubuntu\'s disk lives on drive C:. Free some space, then press Download again.' });
    assert.equal(dl({ hostDiskFreeGb: 32 }).problem, null);
    const partNem = { ...status([]), models: [{ folder: 'Qwen3.8-27B-NVFP4', gb: 15, partial: true }] };
    assert.equal(dl({ st: partNem, hostDiskFreeGb: 20 }).problem, null, 'what is already downloaded counts: 6.9 GB left to fetch');
    assert.equal(dl({ st: { ...partNem, models: [{ ...partNem.models[0], gb: 21.9, partial: false }] }, hostDiskFreeGb: 1 }).problem, null, 'downloaded: nothing to fetch');
    assert.match(V.diskCheck(lin({ st: { ...fresh, diskFreeGb: 40 } }), c.vllm.library[0], { venv: true, keepGb: 10, button: 'Install vLLM' }).problem,
        /^Not enough free disk: vLLM and Qwen3\.6 35B-A3B · NVFP4 need about 33 GB, and 40 GB are free \(the farm leaves 10 GB free beside it\)\. Free some space, then press Install vLLM again\.$/);
    assert.match(V.diskCheck(lin({ st: { ...fresh, diskFreeGb: 15 } }), null, { venv: true, keepGb: 10, button: 'Update vLLM' }).problem, /^Not enough free disk: vLLM needs about 10 GB/);
    // Where vLLM lives.
    assert.equal(V.resolveRoot(c, status([])), '/home/me/lol-vllm');
    assert.equal(V.resolveRoot(c, { ...status([]), installs: [{ root: '/home/me/lol-spike' }] }), '/home/me/lol-spike', 'the spike\'s install is reused');
    assert.equal(V.resolveRoot({ vllm: { root: '~/x' } }, status([])), '/home/me/x');
    assert.equal(V.resolveRoot(c, null), '~/lol-vllm');
});

test('vLLM: wsl.exe\'s UTF-16, its list, and status.sh\'s report as recorded (§11.1-14)', () => {
    const bytes = fs.readFileSync(path.join(FIX, 'wsl-l-v.bin'));
    assert.ok(bytes[1] === 0 && bytes[0] !== 0xff, 'recorded as wsl.exe writes it: UTF-16LE, no BOM');
    assert.match(V.decodeWsl(bytes), /NAME\s+STATE\s+VERSION/);
    assert.equal(V.decodeWsl(Buffer.concat([Buffer.from([0xff, 0xfe]), Buffer.from('Ubuntu', 'utf16le')])), 'Ubuntu');
    assert.equal(V.decodeWsl(Buffer.from('Ubuntu ✓', 'utf8')), 'Ubuntu ✓');
    const list = V.parseWslList(bytes);
    assert.deepEqual(list, [{ name: 'Ubuntu', state: 'Running', version: 2, isDefault: true }]);
    assert.equal(V.defaultDistro(list), 'Ubuntu');
    const fr = V.parseWslList(Buffer.from('  NOM               ÉTAT                    VERSION\r\n* docker-desktop    En cours d\'exécution    2\r\n  Ubuntu            Arrêté                  1\r\n  Debian            Arrêté                  2\r\n', 'utf16le'));
    assert.deepEqual(fr.map((d) => [d.name, d.state, d.version]), [['docker-desktop', 'En cours d\'exécution', 2], ['Ubuntu', 'Arrêté', 1], ['Debian', 'Arrêté', 2]]);
    assert.equal(V.defaultDistro(fr), 'Debian', 'not Docker Desktop\'s, not a WSL 1 one');
    // status.sh's report, recorded by farm/vllm/test_scripts.sh with two fake servers beside the production one.
    const st = V.parseStatus(fs.readFileSync(path.join(FIX, 'vllm-status.txt'), 'utf8'));
    assert.deepEqual([st.home, st.cc], ['/home/ateliernum', '/usr/bin/gcc']);
    assert.deepEqual([st.gpu.name, Math.round(st.gpu.totalGib * 100) / 100, st.gpu.cap], [PRO, 95.59, 12]);
    assert.deepEqual(st.installs.map((i) => [i.root, i.version, i.link]), [['/tmp/lol-as-root', '0.30.0', false], ['/tmp/lol-as-root2', '0.30.0', false], ['/tmp/lol-as-link', '0.30.0', true]]);
    assert.deepEqual(st.models.map((m) => [m.folder, m.vision, m.native, m.partial]), [['M1', true, 262144, false], ['M2', false, 32768, true]]);
    assert.deepEqual({ ...st.running, argv: st.running.argv.slice(0, 3) }, { pgid: 6843, port: 46361, minFreeGb: null, managedArgs: null, argv: ['/tmp/lol-as-root/hf/Qwen3.6-35B-A3B-NVFP4', '--uds', '/tmp/lol-as-root/run/vllm.sock'], ready: true });
    assert.equal(st.running.argv[st.running.argv.length - 1], '{"max_new_tokens": 32768}');
    assert.deepEqual(st.found, [{ root: '/home/ateliernum/lol-spike', port: 8100, pgid: 401 }, { root: '/tmp/lol-as-root', port: 46361, pgid: 6843 }, { root: '/tmp/lol-as-root2', port: 47463, pgid: 6844 }]);
    assert.deepEqual([st.managed, st.installing, st.guardLine], [false, null, null]);
    const b64 = Buffer.from(['--served-model-name', 'm', '--x', 'a b'].join('\0')).toString('base64');
    const m = V.parseStatus(`running=5\nenv=LOL_VLLM_ARGS_B64=${b64}\nenv=LOL_VLLM_MIN_FREE_GB=8\nmanaged=1\nguard=[guard] t 5 GB\n`);
    assert.deepEqual([m.running.managedArgs, m.running.minFreeGb, m.running.port, m.running.ready, m.managed, m.guardLine], [['--served-model-name', 'm', '--x', 'a b'], 8, 8100, false, true, '[guard] t 5 GB']);
    assert.deepEqual(V.memOf(V.parseStatus('gpu=NVIDIA GB10, [N/A], [N/A], 12.1\nmem_total_kb=124991588\nmem_available_kb=115343360\n')).unified, true);
});

// ---- PLUGIN_PROGRESS_PLAN (the owner, 2026-11-27): a plugin's first install on the panel's job bar ----------------
test('PLUGIN_PROGRESS: a plugin that is not installed turns on as a job: the request answers at once, the bar carries each step and the bytes, the end its own sentence', async () => {
    const { makeJobs, pluginToggle } = require('../src/commands/up');
    const quiet = { ok() {}, err() {}, step() {}, warn() {} };
    const jobs = makeJobs({ logger: quiet });
    const svc = { id: 'fake', label: 'Fake plugin', pid: null, installed: () => false };
    let release; const held = new Promise((r) => { release = r; });
    const r = pluginToggle(jobs, svc, true, {}, async (on, progress) => {
        assert.equal(on, true);
        progress('Installing torch (CPU build, ~0.9 GB) for Classify …', null);
        progress('Installing torch (CPU build): downloading torch-2.9.1+cpu-cp312-cp312-win_amd64.whl', 40, { bytes: 40_000_000, total: 100_000_000 });
        await held;
        progress('Starting Fake plugin …', null);
        return { ok: true, enabled: true, message: 'Fake up — the Computer’s box works on this farm.' };
    });
    assert.equal(r.ok, true);
    assert.equal(r.started, true, 'the request answers at once, the install running behind it');
    assert.deepEqual([r.job.kind, r.job.plugin, r.job.label], ['plugin', 'fake', 'Turning on Fake plugin'], 'the panel knows which plugin is installing');
    await new Promise((res) => setImmediate(res));
    const mid = jobs.jobView();
    assert.equal(mid.done, false);
    assert.equal(mid.message, 'Installing torch (CPU build): downloading torch-2.9.1+cpu-cp312-cp312-win_amd64.whl', 'the step, as the install said it');
    assert.deepEqual([mid.bytes, mid.total, mid.percent], [40_000_000, 100_000_000, 40], 'and its bytes against the total');
    assert.equal(pluginToggle(jobs, { ...svc, id: 'other' }, true, {}, async () => ({ ok: true })).ok, false, 'one admin job at a time, as an engine switch');
    release();
    await new Promise((res) => setTimeout(res, 10));
    const end = jobs.jobView();
    assert.deepEqual([end.done, end.ok, end.message], [true, true, 'Fake up — the Computer’s box works on this farm.'], 'it ends with the plugin’s own sentence');
});

test('PLUGIN_PROGRESS: an installed plugin turns on, and any plugin turns off, as before: a quick op, no job', async () => {
    const { makeJobs, pluginToggle } = require('../src/commands/up');
    const jobs = makeJobs({ logger: { ok() {}, err() {}, step() {}, warn() {} } });
    const seen = [];
    const set = async (on, progress) => { seen.push([on, progress]); return { ok: true, enabled: on }; };
    const installed = { id: 'a', label: 'A', pid: null, installed: () => true };
    const fresh = { id: 'b', label: 'B', pid: null, installed: () => false };
    const running = { id: 'c', label: 'C', pid: 1234, installed: () => false };
    assert.deepEqual(await pluginToggle(jobs, installed, true, {}, set), { ok: true, enabled: true });
    assert.deepEqual(await pluginToggle(jobs, fresh, false, {}, set), { ok: true, enabled: false }, 'turning off never installs');
    assert.deepEqual(await pluginToggle(jobs, running, true, {}, set), { ok: true, enabled: true }, 'one already running answers as before');
    assert.deepEqual(seen, [[true, null], [false, null], [true, null]], 'no progress: the panel’s reply says it all');
    assert.equal(jobs.jobView(), null, 'no job opened');
});

test('Review 2026-11-29 L5: Document search not on disk turns on from the panel as a job, its first step on the bar', async () => {
    const { makeJobs, pluginToggle } = require('../src/commands/up');
    const { DESCRIPTORS } = require('../src/plugins/registry');
    // The real descriptor. An empty llama.cpp folder makes it "not on disk" without touching the farm's own build or
    // models: ensureEmbed finds no llama-server there and declines, so nothing is downloaded.
    const empty = fs.mkdtempSync(path.join(os.tmpdir(), 'lol-l5-'));
    try {
        const config = { llamacpp: { binDir: empty }, embed: { enabled: true, port: 8994 }, proxy: { host: '127.0.0.1' } };
        const svc = new FarmService(DESCRIPTORS.find((d) => d.id === 'embed'));
        assert.equal(svc.installed(config), false, 'nothing on disk: not installed');
        const jobs = makeJobs({ logger: { ok() {}, err() {}, step() {}, warn() {} } });
        const runtime = { log: { step() {}, warn() {}, ok() {}, err() {}, childPrefix: () => () => {} }, pluginKey: () => 'k' };
        const seen = [];
        const r = pluginToggle(jobs, svc, true, config, async (on, progress) => {
            const res = await svc.start(config, runtime, (m, p, b) => { seen.push(m); progress(m, p, b); });
            return res.ok ? { ok: true, enabled: true, message: res.message } : { ok: false, error: 'Document search did not come up.' };
        });
        assert.equal(r.started, true, `a job, not the quick path that holds the request for the whole download: ${JSON.stringify(r)}`);
        assert.equal(r.job.plugin, 'embed');
        await new Promise((res) => setTimeout(res, 20));
        assert.ok(seen.length && /^Document search: preparing /.test(seen[0]), `the bar's first step is the plugin's own: ${seen[0]}`);
        assert.deepEqual([jobs.jobView().done, jobs.jobView().ok], [true, false], 'no llama-server there: it ends red');
    } finally { fs.rmSync(empty, { recursive: true, force: true }); }
});

test('PLUGIN_PROGRESS: a failed install ends the job red, naming the step that failed', async () => {
    const { makeJobs, pluginToggle } = require('../src/commands/up');
    const jobs = makeJobs({ logger: { ok() {}, err() {}, step() {}, warn() {} } });
    const svc = { id: 'classify', label: 'Classify (Laya)', pid: null, installed: () => false };
    pluginToggle(jobs, svc, true, {}, async (on, progress) => {
        progress('Installing Laya 0.3.20 …', null);
        return { ok: false, error: 'Classify (Laya) did not come up — see the farm log.' };
    });
    await new Promise((res) => setTimeout(res, 10));
    const end = jobs.jobView();
    assert.deepEqual([end.done, end.ok], [true, false]);
    assert.equal(end.error, 'Installing Laya 0.3.20: Classify (Laya) did not come up — see the farm log.', `the step that failed, then the farm log: ${end.error}`);
    // A plugin that says WHY (a whole sentence: the SVG tracer's install) ends on that reason (review 2026-12-03).
    const jobs2 = makeJobs({ logger: { ok() {}, err() {}, step() {}, warn() {} } });
    pluginToggle(jobs2, { id: 'svg', label: 'SVG tracer', pid: null, installed: () => false }, true, {}, async (on, progress) => {
        progress('it needs vLLM, installed from the panel’s vLLM section first.', null);
        return { ok: false, error: 'SVG tracer did not come up — see the farm log.' };
    });
    await new Promise((res) => setTimeout(res, 10));
    assert.equal(jobs2.jobView().error, 'SVG tracer did not come up: it needs vLLM, installed from the panel’s vLLM section first.');
});

test('PLUGIN_PROGRESS: pip’s raw progress lines become a file, its bytes, and the install phase; pipInstall passes them on', async () => {
    const { pipLine, pipInstall } = require('../src/plugins/progress');
    // Read on pip 26.2.1 (2026-11-28), `pip download numpy==2.1.3 --progress-bar raw`.
    assert.deepEqual(pipLine('Downloading numpy-2.1.3-cp312-cp312-win_amd64.whl (12.6 MB)'), { file: 'numpy-2.1.3-cp312-cp312-win_amd64.whl' });
    assert.equal(pipLine('  Downloading numpy-2.1.3-cp312-cp312-win_amd64.whl.metadata (60 kB)'), null, 'a wheel’s metadata is not the download');
    assert.deepEqual(pipLine('Progress 262144 of 12566858'), { bytes: 262144, total: 12566858 });
    assert.deepEqual(pipLine('Downloading https://download.pytorch.org/whl/cpu/torch-2.9.1%2Bcpu-cp312-cp312-win_amd64.whl (110.9 MB)'),
        { file: 'torch-2.9.1+cpu-cp312-cp312-win_amd64.whl' }, 'a wheel from another index is named by its file');
    assert.deepEqual(pipLine('Installing collected packages: torch, laya'), { installing: true });
    // The night's real install (2026-11-28 03:17) took torch from pip's cache: no bytes, so the bar says so. The line read
    // on pip 26.2.1, a second `pip download six==1.16.0`: "Using cached six-1.16.0-py2.py3-none-any.whl (11 kB)".
    assert.deepEqual(pipLine('Using cached torch-2.9.1+cpu-cp312-cp312-win_amd64.whl (110.9 MB)'), { cached: 'torch-2.9.1+cpu-cp312-cp312-win_amd64.whl' });
    assert.equal(pipLine('Collecting laya==0.3.20'), null);
    const { EventEmitter } = require('events');
    const { PassThrough } = require('stream');
    const runPip = (lines, code, withProgress) => {
        const calls = []; let argv = null; let stdio = null;
        const spawnFn = (cmd, a, o) => {
            argv = a; stdio = o.stdio;
            const child = new EventEmitter();
            child.stdout = withProgress ? new PassThrough() : null;
            setImmediate(() => {
                if (child.stdout) { for (const l of lines) child.stdout.write(l + '\n'); child.stdout.end(); }
                setTimeout(() => child.emit('exit', code), 5);
            });
            return child;
        };
        const progress = withProgress ? (m, p, d) => calls.push([m, p, d || null]) : null;
        return pipInstall('py', ['torch'], { progress, what: 'Installing torch', spawnFn })
            .then(() => ({ calls, argv, stdio }), (e) => ({ error: e.message, calls, argv }));
    };
    const ok = await runPip(['Collecting torch', 'Downloading torch-2.9.1-cp312-cp312-win_amd64.whl (110.9 MB)', 'Progress 55450000 of 110900000', 'Installing collected packages: torch'], 0, true);
    assert.ok(ok.argv.includes('--progress-bar') && ok.argv.includes('raw') && !ok.argv.includes('-q'), `raw progress, not -q: ${ok.argv}`);
    assert.deepEqual(ok.calls, [
        ['Installing torch: downloading torch-2.9.1-cp312-cp312-win_amd64.whl', null, null],
        ['Installing torch: downloading torch-2.9.1-cp312-cp312-win_amd64.whl', 50, { bytes: 55450000, total: 110900000 }],
        ['Installing torch: installing', null, null],
    ]);
    const boot = await runPip([], 0, false);
    assert.ok(boot.argv.includes('-q') && !boot.argv.includes('raw') && boot.stdio[1] === 'inherit', 'the boot path: -q and the farm log, as before');
    const bad = await runPip(['Progress 1 of 2'], 1, true);
    assert.equal(bad.error, 'pip exited with 1', 'a failed pip rejects, so the install says it failed');
    // Night n° 19 (04:55): a venv's own pip may predate `raw` (pip 24.0, Ubuntu 24.04's, exits 2 with "invalid choice:
    // 'raw'", run here), and each plugin's first install upgrades pip on it: that one runs quiet.
    for (const args of [['-U', 'pip'], ['-U', 'pip', 'setuptools', 'wheel', 'pyyaml']]) {
        let argv = null; let stdio = null;
        const spawnFn = (cmd, a, o) => { argv = a; stdio = o.stdio; const c = new EventEmitter(); setImmediate(() => c.emit('exit', 0)); return c; };
        await pipInstall('py', args, { progress: () => {}, what: 'Updating pip', spawnFn });
        assert.ok(argv.includes('-q') && !argv.includes('--progress-bar') && stdio[1] === 'inherit', `pip's own upgrade, quiet on any pip: ${argv}`);
    }
});

test('PLUGIN_PROGRESS: weights a service downloads at its first start are its folder’s growth, capped below the total', async () => {
    const { watchDownload, dirBytes } = require('../src/plugins/progress');
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'lol-dl-'));
    try {
        fs.writeFileSync(path.join(dir, 'before.bin'), Buffer.alloc(1000));
        assert.equal(await dirBytes(dir), 1000);
        assert.equal(await dirBytes(path.join(dir, 'nope')), 0, 'a folder not there yet is 0');
        const seen = [];
        const w = await watchDownload(dir, 10_000, (b, t) => seen.push([b, t]), 20);
        fs.mkdirSync(path.join(dir, 'blobs'));
        fs.writeFileSync(path.join(dir, 'blobs', 'part.incomplete'), Buffer.alloc(4000));
        await new Promise((res) => setTimeout(res, 120));
        fs.writeFileSync(path.join(dir, 'blobs', 'rest'), Buffer.alloc(9000));
        await new Promise((res) => setTimeout(res, 120));
        w.stop();
        assert.deepEqual(seen[0], [0, 10_000], 'it starts at 0: what was there before is not this download');
        assert.ok(seen.some(([b]) => b === 4000), `the growth, not the folder: ${JSON.stringify(seen)}`);
        assert.equal(seen[seen.length - 1][0], 9900, 'never 100 % before the service answers');
        const n = seen.length;
        await new Promise((res) => setTimeout(res, 60));
        assert.equal(seen.length, n, 'stop() stops it');
    } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});

test('PLUGIN_PROGRESS: Classify counts as installed only with Laya’s weights on disk (a venv alone would download 0.8 GB unseen)', () => {
    const classify = require('../src/classify');
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'lol-laya-'));
    try {
        assert.equal(classify.weightsOnDisk(dir), false, 'no snapshot');
        fs.mkdirSync(path.join(dir, 'snapshots', '55cf4c4'), { recursive: true });
        fs.writeFileSync(path.join(dir, 'snapshots', '55cf4c4', 'rl_agent_config.json'), '{}');
        assert.equal(classify.weightsOnDisk(dir), false, 'a snapshot without its model is a download cut short');
        fs.writeFileSync(path.join(dir, 'snapshots', '55cf4c4', 'model.safetensors'), 'x');
        assert.equal(classify.weightsOnDisk(dir), true);
    } finally { fs.rmSync(dir, { recursive: true, force: true }); }
    const desc = require('../src/plugins/registry').DESCRIPTORS.find((d) => d.id === 'classify');
    assert.ok(/classify\.ready\(\)/.test(String(desc.installed)), 'the registry asks ready(): the venv and the weights');
    assert.equal(typeof desc.download, 'function', 'and follows the weights’ download on the bar');
});

test('PLUGIN_PROGRESS: the panel’s row of the plugin being installed reads installing, its button Installing… and disabled; the others keep theirs', () => {
    // Night n° 19 saw it in a headless Edge only; this renders the panel's own plugin rows from its source.
    const html = fs.readFileSync(path.join(__dirname, '..', 'src', 'admin', 'index.html'), 'utf8');
    const start = html.indexOf('  const plugins = s.plugins || {};');
    const end = html.indexOf('  // Client-side plugin (Blender)');
    const escAt = html.indexOf('function esc(s)');
    assert.ok(start > 0 && end > start && escAt > 0, 'panel source moved — update the extraction anchors');
    const esc = html.slice(escAt, html.indexOf('\n', escAt));
    const rows = (/** @type {any} */ s) => {
        const ctx = {};
        new Function('ctx', 's', esc + '\n' + html.slice(start, end) + '; ctx.out = pluginRows;')(ctx, s);
        return /** @type {string} */ (ctx.out).split('<div class="row">').filter(Boolean);
    };
    const plugins = { stt: { label: 'Speech to text', enabled: false }, ocr: { label: 'Document OCR', enabled: true, healthy: true } };
    const [stt, ocr] = rows({ plugins, job: { kind: 'plugin', plugin: 'stt', done: false } });
    assert.match(stt, /installing — the bar at the top shows each step/);
    assert.match(stt, /<button class="start" disabled aria-label="Installing Speech to text">Installing…<\/button>/);
    assert.doesNotMatch(stt, /data-pact/, 'no Enable to press twice while it installs');
    assert.match(ocr, /runs on this box · on/);
    assert.match(ocr, /data-pact="disable" data-id="ocr"/, 'another plugin keeps its own button');
    const [sttDone] = rows({ plugins, job: { kind: 'plugin', plugin: 'stt', done: true, ok: false } });
    assert.match(sttDone, /runs on this box · off/, 'a job that ended gives the row back');
    assert.match(sttDone, /data-pact="enable" data-id="stt"/);
    const [sttOther] = rows({ plugins, job: { kind: 'download', plugin: null, done: false } });
    assert.match(sttOther, /data-pact="enable" data-id="stt"/, 'another kind of job leaves the rows alone');
});

test('a vLLM start says what it does and that it stops by itself: its note under the bar, the kernel phase\'s true words (FARM_START_PLAN step 2)', async () => {
    // 2026-11-23: a start rebuilding its kernels sat 3 minutes on "the first start takes a few minutes longer" (it was
    // no first start), and was stopped from the panel at 5 min 7 s, about a minute before it would have been ready.
    const { makeJobs } = require('../src/commands/up');
    const quiet = { ok() {}, err() {}, step() {}, warn() {} };
    const jobs = makeJobs({ logger: quiet });
    let release; const held = new Promise((r) => { release = r; });
    jobs.runJob('engine', 'Starting vLLM', async () => { await held; return { ok: true }; }, { note: 'If vLLM writes nothing for 10 minutes, the farm stops it by itself.' });
    await new Promise((r) => setImmediate(r));
    assert.equal(jobs.jobView().note, 'If vLLM writes nothing for 10 minutes, the farm stops it by itself.', 'the job carries its note');
    jobs.runDownload('download', 'Downloading X', async () => ({ ok: true }));
    release(); await new Promise((r) => setTimeout(r, 10));
    const html = fs.readFileSync(path.join(__dirname, '..', 'src', 'admin', 'index.html'), 'utf8');
    const start = html.indexOf('function barOf');
    const end = html.indexOf('\n}\n', start) + 2;
    assert.ok(start > 0 && end > start, 'panel source moved — update the extraction anchors');
    const ctx = {};
    new Function('ctx', 'esc', 'dur', 'sizeOf', 'rateOf', 'etaOf', html.slice(start, end) + '; ctx.barOf = barOf;')(ctx, (s) => String(s), (sec) => `${sec}s`, String, String, String);
    const running = { label: 'Starting vLLM', message: 'preparing the GPU', percent: null, done: false, startedAt: Date.now() - 290_000, note: 'If vLLM writes nothing for 10 minutes, the farm stops it by itself.' };
    const bar = ctx.barOf(running, 'job');
    assert.ok(/running for 29\ds/.test(bar), `the time it has run is still there: ${bar}`);
    assert.ok(bar.includes('If vLLM writes nothing for 10 minutes, the farm stops it by itself.'), `and the note under it: ${bar}`);
    assert.ok(!ctx.barOf({ ...running, done: true, ok: true, message: 'vLLM is ready.' }, 'job').includes('stops it by itself'), 'a finished job no longer says it');
    const V = require('../src/vllm');
    const k = V.startPhase('(EngineCore pid=1) INFO 11-23 11:08:04 [monitor.py:62] [backbone] torch.compile took 0.50 s in total\n');
    assert.equal(k.key, 'kernels');
    assert.ok(!/first start/.test(k.text), `no "first start" on what may be a rebuild: ${k.text}`);
    assert.ok(/after vLLM is installed or updated/.test(k.text), `it says when it takes long: ${k.text}`);
    // 2026-11-24 (review n° 15): Qwen3.8's first start sat 7 min 34 s on this phase (Qwen3.6's rebuilds: 168-250 s), so
    // "up to 5 minutes" was false where it matters most. A bound it gives must hold for the slowest one measured.
    const bound = /up to (\d+) minutes/.exec(k.text);
    assert.ok(!bound || Number(bound[1]) >= 8, `no bound shorter than a measured build (7 min 34 s): ${k.text}`);
    // And a model's first start builds kernels of its own (Qwen3.6's set and Qwen3.8's differ, 2026-11-24): the phase and
    // the panel's Use this say so, where a switch to a model never served starts one.
    assert.ok(/first time with a model/.test(k.text), `a model's first start is named: ${k.text}`);
    const use = html.slice(html.indexOf("on('button[data-vuse]'"), html.indexOf("on('button[data-vrm]'"));
    assert.ok(/about 2 minutes, longer the first time with a model/.test(use), 'Use this says a first start with a model takes longer');
});

test('the download slot: outside serialize and busy(), a restart and a switch run during it, one download at a time, Stop cancels (§11.1-16, D7)', async () => {
    const { makeJobs } = require('../src/commands/up');
    const quiet = { ok() {}, err() {}, step() {}, warn() {} };
    let kicks = 0;
    const jobs = makeJobs({ kick: () => { kicks++; }, logger: quiet });
    let release; const held = new Promise((r) => { release = r; });
    let cancelledSeen = null; let cancelRan = 0;
    const d = jobs.runDownload('download', 'Downloading Qwen3.6', async (progress, ctl) => {
        progress('downloading Qwen3.6 — 1 of 23 GB', 4, { bytes: 1e9, total: 23e9 });
        await held;
        cancelledSeen = ctl.cancelled();
        return ctl.cancelled() ? { ok: false, error: 'Stopped. Press Download again to go on: the files it finished are kept.' } : { ok: true };
    }, { cancel: () => { cancelRan++; release(); } });
    assert.equal(d.ok, true);
    await new Promise((r) => setImmediate(r));
    assert.equal(jobs.busy(), false, 'a download is not the busy job: clients never see it, nothing is refused because of it');
    assert.equal(jobs.jobView(), null);
    assert.deepEqual([jobs.downloadView().label, jobs.downloadView().bytes, jobs.downloadView().total, jobs.downloadView().cancellable], ['Downloading Qwen3.6', 1e9, 23e9, true]);
    // serialize is free: the crash handler (onVllmDown) runs at once, not after 23 GB.
    let ranInSerialize = false;
    await jobs.serialize(async () => { ranInSerialize = true; });
    assert.ok(ranInSerialize, 'serialize does not wait for the download');
    // A restart job, then a switch, run to their end while the download still runs.
    const order = [];
    const r1 = jobs.runJob('engine', 'Restarting vLLM after it stopped unexpectedly', async () => { order.push('restart'); return { ok: true }; });
    assert.equal(r1.ok, true, 'the restart is not refused');
    assert.equal(jobs.busy(), true, 'the restart job is what clients see');
    assert.equal(jobs.runJob('backend', 'Switching to Ollama', async () => ({ ok: true })).ok, false, 'one admin job at a time still');
    await new Promise((r) => setTimeout(r, 20));
    assert.deepEqual(order, ['restart']);
    assert.equal(jobs.jobView().done, true);
    const r2 = jobs.runJob('backend', 'Switching to Ollama', async () => { order.push('switch'); return { ok: true }; });
    assert.equal(r2.ok, true, 'a switch to another engine is not refused by the download');
    await new Promise((r) => setTimeout(r, 20));
    assert.deepEqual(order, ['restart', 'switch']);
    assert.equal(jobs.downloadView().done, false, 'the download is still running');
    // One download at a time, and the panel says which.
    const second = jobs.runDownload('download', 'Downloading Nemotron', async () => ({ ok: true }));
    assert.deepEqual([second.ok, second.error], [false, 'A download is already running: Downloading Qwen3.6.']);
    // Stop.
    assert.equal(jobs.cancel('download').ok, true);
    assert.equal(jobs.downloadView().cancellable, false, 'Stop shows once');
    assert.equal(jobs.cancel('download').already, true);
    await new Promise((r) => setTimeout(r, 20));
    assert.equal(cancelRan, 1);
    assert.equal(cancelledSeen, true, 'the body reads the cancel');
    assert.deepEqual([jobs.downloadView().done, jobs.downloadView().ok, jobs.downloadView().cancelled], [true, false, true]);
    assert.equal(jobs.downloading(), null);
    assert.equal(jobs.runDownload('download', 'Downloading Nemotron', async () => ({ ok: true })).ok, true, 'the next one may start');
    assert.equal(jobs.cancel('job').ok, false, 'nothing runs in the job slot now');
    // A job whose body has returned does not refuse the one queued from inside serialize (onVllmDown → restart).
    let refused = null;
    jobs.runJob('engine', 'Checking', async () => {
        jobs.serialize(async () => { refused = jobs.runJob('engine', 'Restarting', async () => ({ ok: true })).ok === false; });
        return { ok: true };
    });
    await new Promise((r) => setTimeout(r, 20));
    assert.equal(refused, false, 'the restart queued while a job ran is not refused by that finished job');
    // Its end is recorded too (review 2026-10-07: a runtime file still naming a download's root after it ended let
    // `lol down` stop the vLLM someone else runs there): onSettled runs once the slot is free.
    let seenFree = null;
    jobs.runDownload('download', 'Downloading Fake', async () => ({ ok: true }), { onSettled: () => { seenFree = jobs.downloading() === null; } });
    await new Promise((r) => setTimeout(r, 20));
    assert.equal(seenFree, true);
    // The model download of the farm's own slot never blocks using another model; an install does (§3.5).
    const V = require('../src/vllm');
    const c = defaultConfig();
    const st = V.parseStatus(['home=/home/me', 'arch=x86_64', 'curl=/usr/bin/curl', 'gpu=NVIDIA RTX PRO 6000 Blackwell Workstation Edition, 97887, 90000, 12.0',
        'disk_free_kb=900000000', 'install=/home/me/lol-vllm 0.30.0', 'model=Qwen3.6-35B-A3B-NVFP4 23400000 vision=1 native=262144 partial=0', 'installing=77'].join('\n'));
    const probe = { platform: 'linux', arch: 'x64', st };
    const blocking = 'A download started earlier is still running. Wait for it, or stop it here.';
    assert.ok(!V.problemsFrom({ ...probe, installKind: 'download' }, c).problems.includes(blocking), 'downloading model Y never blocks using model X');
    assert.ok(V.problemsFrom({ ...probe, installKind: 'install' }, c).problems.includes(blocking));
    assert.ok(V.problemsFrom(probe, c).problems.includes(blocking), 'one nobody here started blocks too');
    const upSrc = fs.readFileSync(path.join(__dirname, '..', 'src', 'commands', 'up.js'), 'utf8');
    assert.equal((upSrc.match(/d && d\.kind === 'install'\) return/g) || []).length, 3, 'Start, the switch to vLLM and a preset that picks vLLM refuse while an install runs');
    assert.ok(upSrc.includes("if (dl && dl.kind === 'install') return { ok: false, message: 'vLLM is being installed: wait for it, or stop it.' }"), 'and so does every start');
});

test('the gate: while the farm\'s vLLM is not ready a generation gets 503 with why, after the password and before a seat (§3.10)', async () => {
    const http = require('http');
    const seatsMod = require('../src/seats');
    const upstream = http.createServer((req, res) => { res.writeHead(200, { 'content-type': 'application/json' }); res.end('{"data":[]}'); });
    await new Promise((r) => upstream.listen(0, '127.0.0.1', r));
    const seats = seatsMod.createSeats({ capacity: () => 4, idleReleaseSec: () => 900 });
    let down = { message: 'This farm\'s model is starting: about 2 minutes. Try again then.', code: 'lol_engine_starting', retryAfter: 120 };
    const gate = await seatsMod.startSeatGate({ host: '127.0.0.1', port: 0, upstreamPort: upstream.address().port, seats, idleReleaseSec: () => 900, password: () => 'pw', unavailable: () => down });
    const send = (method, p, key) => new Promise((resolve, reject) => {
        const req = http.request({ host: '127.0.0.1', port: gate.address().port, method, path: p, headers: { 'content-type': 'application/json', ...(key ? { authorization: `Bearer ${key}` } : {}) } }, (res) => {
            let buf = ''; res.on('data', (ch) => { buf += ch; }); res.on('end', () => resolve({ status: res.statusCode, headers: res.headers, body: buf }));
        });
        req.on('error', reject);
        req.end(method === 'POST' ? '{"model":"assistant","messages":[]}' : undefined);
    });
    try {
        assert.equal((await send('POST', '/v1/chat/completions', 'nope')).status, 401, 'the password is checked first');
        const r = await send('POST', '/v1/chat/completions', 'pw');
        assert.equal(r.status, 503);
        assert.equal(r.headers['retry-after'], '120', 'a start takes about 2 minutes');
        assert.equal(r.headers['access-control-allow-origin'], '*');
        assert.deepEqual(JSON.parse(r.body).error, { message: down.message, type: 'api_error', code: 'lol_engine_starting' });
        assert.equal(seats.view().length, 0, 'no seat is held for a model that is not there');
        assert.equal((await send('GET', '/v1/models', 'pw')).status, 200, 'the model list stays open');
        // Stopped is its own case, not "starting" (review 2026-11-05).
        down = { message: 'This farm\'s model is stopped for now. Try again later.', code: 'lol_engine_stopped', retryAfter: 60 };
        const st = await send('POST', '/v1/chat/completions', 'pw');
        assert.deepEqual([st.status, st.headers['retry-after'], JSON.parse(st.body).error], [503, '60', { message: down.message, type: 'api_error', code: 'lol_engine_stopped' }]);
        // The farm's own thunk gives both shapes.
        const upSrc = fs.readFileSync(path.join(__dirname, '..', 'src', 'commands', 'up.js'), 'utf8');
        assert.ok(upSrc.includes("code: 'lol_engine_starting', retryAfter: 120 }") && upSrc.includes("code: 'lol_engine_stopped', retryAfter: 60 }"), 'up.js names both cases');
        down = null;
        assert.equal((await send('POST', '/v1/chat/completions', 'pw')).status, 200, 'ready: through');
        assert.equal(seats.view().length, 1);
    } finally { gate.close(); upstream.close(); }
});

test('document reading beside vLLM uses gemma4:12b when it is installed; beside llama.cpp or an external server, its own choice (§1.4)', () => {
    const c = defaultConfig();
    c.models = [{ id: 'qwen3.8:latest', default: true, vision: true }];
    assert.equal(resolveOcrModel(c, ['qwen3.8:latest', 'gemma4:12b']), 'qwen3.8:latest', 'Ollama serves: its own default reads');
    c.vllm.enabled = true;
    assert.equal(resolveOcrModel(c, ['qwen3.8:latest', 'gemma4:12b']), 'gemma4:12b', 'vLLM serves: the model that fits the 9 GB kept for it');
    assert.equal(resolveOcrModel(c, ['qwen3.8:latest']), 'qwen3.8:latest', 'not installed: today\'s choice');
    assert.equal(resolveOcrModel(c), 'qwen3.8:latest');
    // Only beside vLLM, where the 9 GB reserve exists (review 2026-10-07): a llama.cpp farm chose its standby vision
    // default to fit beside llama-server, and an external server's farm keeps its own choice.
    c.vllm.enabled = false; c.llamacpp.enabled = true;
    c.models = [{ id: 'qwen3-vl:4b', default: true, vision: true }];
    assert.equal(resolveOcrModel(c, ['qwen3-vl:4b', 'gemma4:12b']), 'qwen3-vl:4b', 'llama.cpp: its own vision default');
    // … but not the shipped default (2026-11-10): 19 GB nobody chose to fit beside llama-server.
    c.models = [{ id: 'gemma4:26b', default: true }];
    assert.equal(resolveOcrModel(c, ['gemma4:26b', 'gemma4:12b']), 'gemma4:12b', 'llama.cpp beside the shipped default: the 8 GB reader');
    assert.equal(resolveOcrModel(c, ['gemma4:26b']), 'gemma4:26b', 'not downloaded: the default, as before');
    c.models = [{ id: 'qwen3-vl:4b', default: true, vision: true }];
    c.llamacpp.enabled = false; c.external.enabled = true;
    assert.equal(resolveOcrModel(c, ['qwen3-vl:4b', 'gemma4:12b']), 'qwen3-vl:4b', 'an external server: unchanged');
    c.external.enabled = false; c.vllm.enabled = true;
    c.ocr.model = 'mine:1b';
    assert.equal(resolveOcrModel(c, ['gemma4:12b']), 'mine:1b', 'an explicit choice wins');
});

test('vLLM plumbing helpers: the distribution\'s disk folder, install steps and download failures in plain words', () => {
    const V = require('../src/vllm');
    const reg = [
        'HKEY_CURRENT_USER\\Software\\Microsoft\\Windows\\CurrentVersion\\Lxss',
        '    DefaultDistribution    REG_SZ    {919701f6}',
        '',
        'HKEY_CURRENT_USER\\Software\\Microsoft\\Windows\\CurrentVersion\\Lxss\\{1111}',
        '    BasePath    REG_SZ    \\\\?\\D:\\wsl\\docker',
        '    DistributionName    REG_SZ    docker-desktop',
        '',
        'HKEY_CURRENT_USER\\Software\\Microsoft\\Windows\\CurrentVersion\\Lxss\\{919701f6}',
        '    DistributionName    REG_SZ    Ubuntu',
        '    Version    REG_DWORD    0x2',
        '    BasePath    REG_SZ    C:\\Users\\me\\AppData\\Local\\wsl\\{919701f6}',
    ].join('\r\n');
    assert.equal(V.lxssBasePath(reg, 'Ubuntu'), 'C:\\Users\\me\\AppData\\Local\\wsl\\{919701f6}');
    assert.equal(V.lxssBasePath(reg, 'docker-desktop'), 'D:\\wsl\\docker', 'the \\\\?\\ prefix goes');
    assert.equal(V.lxssBasePath(reg, 'Debian'), null);
    assert.equal(V.installStepText('vllm', { version: '0.30.0' }), 'downloading vLLM 0.30.0 and its GPU libraries (about 8 GB)');
    // The meter is the folder on disk, which Hugging Face's downloader fills in large pieces, late (the live test):
    // the text says the number jumps, so a low one does not read as stuck.
    assert.equal(V.installStepText('model', { label: 'Qwen3.6', bytes: 12.34e9, total: 23.4e9 }), 'downloading Qwen3.6 — 12 of 23 GB on disk so far (files are written in large pieces, so this number jumps)');
    assert.equal(V.installStepText('model', { label: 'Qwen3.6', bytes: 1.25e9, total: 2.5e9 }), 'downloading Qwen3.6 — 1.3 of 2.5 GB on disk so far (files are written in large pieces, so this number jumps)');
    assert.equal(V.installStepText('cuda-pins'), 'matching the CUDA compiler to the GPU libraries');
    // Every step install.sh announces has its own words on the panel's bar (FARM_START step 3 added gpu-kernels).
    const steps = [...fs.readFileSync(path.join(__dirname, '..', 'vllm', 'install.sh'), 'utf8').matchAll(/echo "\[lol-step\] ([a-z-]+)/g)].map((m) => m[1]);
    assert.ok(steps.includes('gpu-kernels') && steps.length >= 7, steps.join(' '));
    for (const st of steps) assert.notEqual(V.installStepText(st), 'working', `install.sh's step ${st} has no words on the panel`);
    assert.equal(V.installStepText('gpu-kernels'), 'downloading precompiled GPU kernels (about 200 MB), so vLLM\'s first start takes minutes less');
    assert.equal(V.downloadFailure({ kind: 'gated' }, 'a/b'), 'Hugging Face asks for an account to download this model. Pick another model.');
    assert.equal(V.downloadFailure({ kind: 'notfound' }, 'a/b'), 'There is no model named a/b on Hugging Face. Check the name.');
    assert.equal(V.downloadFailure({ kind: 'disk' }, 'a/b'), 'The disk is full. Free some space, then press Download again.');
    assert.equal(V.downloadFailure({ kind: 'network', error: 'httpx.ReadTimeout: The read operation timed out' }, 'a/b'), 'The download stopped: The read operation timed out. Press Download again to go on: the files it finished are kept.');
    // The share path a log is read through, never through a shell.
    assert.equal(V.logFile({ platform: 'win32', distro: 'Ubuntu', root: '/home/me/lol-vllm' }), '\\\\wsl.localhost\\Ubuntu\\home\\me\\lol-vllm\\logs\\vllm.log');
    assert.equal(V.logFile({ platform: 'linux', root: '/home/me/lol-vllm' }), '/home/me/lol-vllm/logs/vllm.log');
    assert.equal(V.logFile({ platform: 'linux', root: '~/lol-vllm' }), null, 'only an absolute root');
});

// ---- vLLM, run by the farm: the panel and its admin controls (slice C: §11.1 items 17-18) ----------------------

// The checks of this computer the panel tests work from: an RTX PRO 6000 with Qwen3.6 and Gemma 4 12B downloaded (Nemotron
// until 2026-12-18, when the blind models left the list).
const proStatus = () => V.parseStatus(['home=/home/me', 'arch=x86_64', 'curl=/usr/bin/curl', `gpu=${PRO}, 97887, 90000, 12.0`,
    'disk_free_kb=900000000', 'install=/home/me/lol-vllm 0.30.0',
    'model=Qwen3.6-35B-A3B-NVFP4 23400000 vision=1 native=262144 partial=0',
    'model=gemma-4-12b-it-NVFP4 9300000 vision=1 native=262144 partial=0',
    'model=Qwen3.8-27B-NVFP4 9000000 vision=1 native=262144 partial=1'].join('\n'));

test('vLLM Apply: what restarts it is decided against what it runs with — 48 → 40 people no, 48 → 80 yes, a context yes, a name no, Automatic memory kept (§5.6, §11.1-17)', () => {
    const c = defaultConfig();
    c.vllm.enabled = true; c.vllm.root = '/home/me/lol-vllm'; c.vllm.parallel = 48; c.vllm.contextLength = 65536;
    const st = proStatus();
    // What production runs: 48 people at 64k, Automatic memory resolved to 50 GiB, vLLM's own cap 128.
    const launch = { ...V.settingsOf(c, '/home/me/lol-vllm'), kvGib: 50, maxNumSeqs: 128, seats: 48 };
    const ch = (body, l = launch) => V.applyChange(c, body, { st, launch: l, root: '/home/me/lol-vllm' });
    assert.equal(ch({ slots: 40 }).restart, false, '48 → 40: inside the cap of 128 requests, applied live');
    assert.deepEqual(ch({ slots: 40 }).patch, { parallel: 40 });
    assert.equal(ch({ slots: 80 }).restart, true, '48 → 80: the cap goes 128 → 256, a restart');
    assert.equal(ch({ context: 32768 }).restart, true, 'a context restarts');
    assert.equal(ch({ name: 'Studio' }).restart, false, 'a name does not');
    assert.deepEqual(ch({ name: 'Studio' }).changes, ['name "Studio"']);
    assert.deepEqual(ch({ slots: 1 }).changes, ['1 person at once'], 'one seat, said right (Apply\'s dry run on a scratch farm, 2026-12-05)');
    assert.deepEqual(ch({ slots: 40 }).changes, ['40 people at once']);
    assert.deepEqual(ch({ kvCacheGib: 'auto' }), { patch: {}, restart: false, seats: 48, changes: [] }, 'Automatic → Automatic: nothing (D9: never worked out again while it runs)');
    assert.equal(ch({ kvCacheGib: 40 }).restart, true, 'a set amount other than what it runs with');
    assert.equal(ch({ kvCacheGib: 50 }).restart, false, 'the amount it runs with, now set: the same launch');
    assert.equal(ch({ model: 'gemma-4-12b' }).restart, true, 'another model');
    assert.deepEqual(ch({ slots: 'auto' }).patch, { parallel: 'auto' });
    assert.equal(ch({ slots: 'auto' }).restart, false, 'Automatic at 64k with 50 GiB is the measured 48: the same cap');
    // Not running: every change is saved for the next start.
    for (const b of [{ slots: 80 }, { context: 32768 }, { kvCacheGib: 40 }]) assert.equal(ch(b, null).restart, false, JSON.stringify(b));
    // Refused, with what to do.
    assert.match(ch({ slots: 0 }).error, /Automatic, or between 1 and 512/);
    assert.match(ch({ slots: 600 }).error, /between 1 and 512/);
    assert.match(ch({ context: 2048 }).error, /between 4096 and 262144 tokens \(this model's maximum\)/);
    assert.match(ch({ context: 524288 }).error, /this model's maximum/);
    assert.match(ch({ kvCacheGib: 200 }).error, /between 1 and 95 GB/);
    assert.equal(ch({ model: 'nope' }).error, 'That model is not in the vLLM list.');
    assert.equal(ch({ model: 'qwen3.8-27b-nvfp4' }).error, 'Qwen3.8 27B · NVFP4 is not downloaded yet: press Download next to it.', 'partly downloaded is not downloaded');
    assert.match(ch({ kvCacheGib: 1, context: 262144 }).error, /less than one person's conversation needs at this context/);
    // Another model that reads less than the context per person: refused, unless the context comes with it.
    const small = { id: 'small', label: 'Small', folder: 'small', repo: null, args: ['--enable-prefix-caching'] };
    const c2 = { ...c, vllm: { ...c.vllm, library: [...c.vllm.library, small] } };
    const st2 = { ...st, models: [...st.models, { folder: 'small', gb: 1, vision: true, native: 4096, partial: false }] };
    assert.equal(V.applyChange(c2, { model: 'small' }, { st: st2, launch }).error, 'Small reads at most 4096 tokens: choose a context per person of 4096 or less with it.');
    assert.deepEqual(V.applyChange(c2, { model: 'small', context: 4096 }, { st: st2, launch }).patch, { model: 'small', contextLength: 4096 });
    // up.js runs exactly this decision (the logic lives in vllm.js, §3.5).
    const upSrc = fs.readFileSync(path.join(__dirname, '..', 'src', 'commands', 'up.js'), 'utf8');
    assert.ok(/vllmMod\.applyChange\(config, \{ \.\.\.body, name \}, \{ st, launch: running \? L : null/.test(upSrc), 'applyVllmSettings uses applyChange');
    assert.ok(/if \(body\.dryRun\) return \{ ok: true, dryRun: true, restart, changes/.test(upSrc), 'and answers a dry run with it');
});

test('the vLLM list: a model added by name or link gets its family\'s flags, a folder on disk too, never twice (§4.4)', () => {
    const lib = defaultConfig().vllm.library;
    const q38e = lib.find((e) => e.id === 'qwen3.8-27b-nvfp4');
    assert.equal(V.repoOf('nvidia/Qwen3.6-35B-A3B-NVFP4'), 'nvidia/Qwen3.6-35B-A3B-NVFP4');
    assert.equal(V.repoOf('https://huggingface.co/Qwen/Qwen3-0.6B/tree/main'), 'Qwen/Qwen3-0.6B');
    assert.equal(V.repoOf('https://huggingface.co/Qwen/Qwen3-0.6B'), 'Qwen/Qwen3-0.6B');
    for (const bad of ['', 'qwen', 'https://example.com/a/b', 'a b/c', '../x/y']) assert.equal(V.repoOf(bad), null, bad);
    // Families: the measured models' own flags for theirs; a generic Qwen3 set; else prefix caching only.
    assert.deepEqual(V.familyArgs('nvidia/Qwen3.5-122B-A10B-NVFP4'), lib[0].args);
    // The 27B's flags without its drafting: another Qwen3.8 checkpoint may have no MTP layer (VLLM_DRAFT_PLAN); and
    // without its 16-bit state, measured on the 27B NVFP4 only (QWEN38_FP16_STATE_PLAN).
    const drop = ['--speculative-config', '--mamba-ssm-cache-dtype'];
    assert.ok(drop.every((f) => q38e.args.includes(f)));
    assert.deepEqual(V.familyArgs('nvidia/Qwen3.8-14B-NVFP4'), q38e.args.filter((a, i, all) => !drop.includes(a) && !drop.includes(all[i - 1])));
    assert.deepEqual(V.familyArgs('nvidia/NVIDIA-Nemotron-Nano-9B'), ['--enable-prefix-caching'], 'Nemotron\'s flags left with it (2026-12-18)');
    assert.deepEqual(V.familyArgs('Qwen/Qwen3-0.6B'), ['--enable-prefix-caching', '--reasoning-parser', 'qwen3', '--enable-auto-tool-choice', '--tool-call-parser', 'hermes']);
    assert.deepEqual(V.familyArgs('mistralai/Mistral-Small'), ['--enable-prefix-caching']);
    assert.ok(V.isGeneric({ args: ['--enable-prefix-caching'] }) && !V.isGeneric(lib[0]), 'no thinking parser: the panel says tools and thinking may not show');
    const a = V.newLibraryEntry({ repo: 'https://huggingface.co/Qwen/Qwen3-0.6B' }, lib);
    assert.equal(a.entry.id, 'qwen3-0.6b');
    assert.equal(a.entry.label, 'Qwen3-0.6B');
    assert.equal(a.entry.repo, 'Qwen/Qwen3-0.6B');
    assert.equal(a.entry.folder, null, 'its folder is the repo\'s name');
    // What it adds boots: the strict schema takes it.
    assert.ok(ConfigSchema.safeParse({ vllm: { library: [...lib, a.entry] } }).success, 'the strict schema accepts the new entry');
    assert.equal(V.newLibraryEntry({ repo: 'nvidia/qwen3.6-35b-a3b-nvfp4' }, lib).error, 'nvidia/qwen3.6-35b-a3b-nvfp4 is already in the list.');
    assert.match(V.newLibraryEntry({ repo: 'not a model' }, lib).error, /Give the name of a model on Hugging Face/);
    // Another owner's model of the same name gets its own folder; a slug already taken gets a number.
    const twin = V.newLibraryEntry({ repo: 'someone/Qwen3.6-35B-A3B-NVFP4' }, lib).entry;
    assert.equal(twin.folder, 'someone--Qwen3.6-35B-A3B-NVFP4');
    assert.equal(twin.id, 'qwen3.6-35b-a3b-nvfp4');
    assert.equal(V.newLibraryEntry({ repo: 'other/qwen3.6-35b-a3b' }, lib).entry.id, 'qwen3.6-35b-a3b-2');
    // A folder found on this computer: its size and whether it sees images come from the check.
    const f = V.newLibraryEntry({ folder: 'my-model' }, lib, [{ folder: 'my-model', gb: 12.34, vision: true }]).entry;
    assert.deepEqual([f.repo, f.folder, f.sizeGb, f.vision, f.label], [null, 'my-model', 12, true, 'my-model']);
    assert.equal(V.newLibraryEntry({ folder: '..' }, lib).error, 'That is not a model folder.');
    assert.equal(V.newLibraryEntry({ folder: 'Qwen3.6-35B-A3B-NVFP4' }, lib).error, 'Qwen3.6-35B-A3B-NVFP4 is already in the list.');
});

test('vLLM list, Gemma 4 and Qwen3-Omni (owner 2026-10-09): their flags, their families, one generation override, the list completed with new built-ins', () => {
    const lib = defaultConfig().vllm.library;
    const gemma = lib.find((e) => e.id === 'gemma-4-12b');
    const omni = lib.find((e) => e.id === 'qwen3-omni-30b-a3b');
    // vLLM's Gemma 4 recipe: its parsers; a message may carry 4 pictures and 1 sound, no video.
    assert.equal(gemma.args.join(' '), '--kv-cache-dtype fp8 --enable-prefix-caching --reasoning-parser gemma4 --enable-auto-tool-choice --tool-call-parser gemma4 --safetensors-load-strategy prefetch --limit-mm-per-prompt {"image":4,"audio":1,"video":0}');
    assert.equal(omni.args.join(' '), '--quantization fp8 --kv-cache-dtype fp8 --enable-prefix-caching --enable-auto-tool-choice --tool-call-parser hermes --override-generation-config {"temperature":0.6,"top_p":0.95,"top_k":20} --limit-mm-per-prompt {"image":4,"audio":1,"video":0}');
    assert.deepEqual([gemma.repo, gemma.vision, gemma.audio, omni.repo, omni.vision, omni.audio], ['unsloth/gemma-4-12b-it-NVFP4', true, true, 'Qwen/Qwen3-Omni-30B-A3B-Instruct', true, true]);
    assert.ok(!lib.find((e) => e.id === 'qwen3.6-35b-a3b').audio, 'the others hear nothing');
    // Families: a Gemma 4 or a Qwen3-Omni added by name gets their flags (vLLM ignores the sound limit for a Gemma 4
    // 31B, which hears none). Omni before the generic Qwen3 set.
    assert.deepEqual(V.familyArgs('nvidia/Gemma-4-31B-IT-NVFP4'), gemma.args);
    assert.deepEqual(V.familyArgs('Qwen/Qwen3-Omni-30B-A3B-Thinking'), omni.args);
    assert.ok(!V.isGeneric(omni) && !V.isGeneric(gemma), 'a tool parser is enough: Omni\'s Instruct does not think');
    // Omni's sampling and the reply cap in ONE --override-generation-config (vLLM keeps a repeated flag's last).
    const s = { modelId: 'qwen3-omni-30b-a3b', ctx: 65536, maxReply: 32768, extraArgs: [] };
    const argv = V.argvFor(omni, s, 40, 64);
    assert.equal(argv.filter((a) => a === '--override-generation-config').length, 1);
    assert.deepEqual(JSON.parse(argv[argv.indexOf('--override-generation-config') + 1]), { temperature: 0.6, top_p: 0.95, top_k: 20, max_new_tokens: 32768 });
    assert.deepEqual(V.flagMap(argv)['--override-generation-config'], { temperature: 0.6, top_p: 0.95, top_k: 20, max_new_tokens: 32768 });
    assert.equal(V.argvFor(lib[0], { ...s, maxReply: null }, 40, 64).includes('--override-generation-config'), false, 'none when nothing to say');
    assert.equal(V.argvFor(lib[0], s, 40, 64).join(' ').includes('--override-generation-config {"max_new_tokens":32768}'), true, 'the others as before');
    // A model with no thinking parser gets no thinking switch: Omni's template turned enable_thinking false into an
    // empty think block and the Instruct model answered "<|im_start|>user" (measured through LiteLLM 1.90).
    const route = (model) => { const c = defaultConfig(); c.vllm.enabled = true; c.vllm.model = model; return buildLitellmConfig(c).model_list[0].litellm_params; };
    assert.deepEqual(route('qwen3-omni-30b-a3b').additional_drop_params, ['chat_template_kwargs']);
    for (const m of ['qwen3.6-35b-a3b', 'gemma-4-12b', 'qwen3.8-27b-nvfp4']) assert.equal(route(m).additional_drop_params, undefined, m);
    // A list saved before these models existed (an Add, a Remove, a take-over) gets them at the next start; one the
    // operator removed stays out; added back by name it is the built-in entry again.
    const saved = ConfigSchema.parse({ vllm: { library: [lib[0], { id: 'mine', label: 'Mine', folder: 'Mine' }] } }).vllm;
    assert.deepEqual(saved.library.map((e) => e.id), ['qwen3.6-35b-a3b', 'mine', 'qwen3.8-27b-nvfp4', 'gemma-4-12b', 'qwen3-omni-30b-a3b', 'gemma-4-26b']);
    const without = ConfigSchema.parse({ vllm: { library: [lib[0]], removed: ['qwen3-omni-30b-a3b', 'nemotron-3.5-lightning', 'flint'] } }).vllm;   // ids no built-in has since 2026-12-18: harmless
    assert.deepEqual(without.library.map((e) => e.id), ['qwen3.6-35b-a3b', 'qwen3.8-27b-nvfp4', 'gemma-4-12b', 'gemma-4-26b'], 'a built-in added since comes back; a removed one does not');
    const back = V.newLibraryEntry({ repo: 'https://huggingface.co/Qwen/Qwen3-Omni-30B-A3B-Instruct' }, without.library);
    assert.deepEqual(back.entry, omni, 'its own entry, measured flags included');
    assert.ok(ConfigSchema.safeParse({ vllm: { library: [...without.library, back.entry] } }).success);
    const upSrc = fs.readFileSync(path.join(__dirname, '..', 'src', 'commands', 'up.js'), 'utf8');
    assert.ok(upSrc.includes("persist('vllm', { library: config.vllm.library, removed: config.vllm.removed || [] });"), 'a Remove remembers a built-in');
    assert.ok(upSrc.includes("config.vllm.removed = (config.vllm.removed || []).filter((id) => id !== r.entry.id);"), 'an Add forgets it');
});

// Flint left the built-in list on 2026-12-18 (it does not see pictures: the owner's "remove the blind models"). What it
// exercised stays, for a model an operator adds: one GGUF file with another repo's config, a minimum vLLM, its parsers, no
// thinking switch, bf16-only memory. Its entry as the list had it, its vision left to the checkpoint as an Add leaves it.
const FLINT_FX = () => ({ id: 'flint', label: 'Flint 40B-A2.5B · NVFP4', repo: 'RecursiveSI/flint-nvfp4-gguf', gguf: 'flint-nvfp4.gguf', configRepo: 'RecursiveSI/flint',
    openThink: true, minVllm: '0.33.0', sizeGb: 22.9, weightsGib: 21.86, vision: null, alwaysThinks: true, presencePenalty: null,
    args: ['--enable-prefix-caching', '--reasoning-parser', 'glm47', '--enable-auto-tool-choice', '--tool-call-parser', 'glm47', '--exclude-tools-when-tool-choice-none'],
    catalog: 'flint', measured: 'flint', note: '' });
const withFlint = () => { const c = defaultConfig(); c.vllm.library.push(FLINT_FX()); return c; };

test('vLLM list, Flint (2026-11-02): one GGUF file with another repo\'s config, vLLM 0.33.0 or newer, its parsers, no thinking switch', () => {
    const c = withFlint(); c.vllm.enabled = true; c.vllm.model = 'flint'; c.vllm.root = '/h/lol-vllm';
    const e = V.vllmEntry(c);
    assert.deepEqual([e.repo, e.gguf, e.configRepo, e.openThink, e.minVllm, e.vision, e.alwaysThinks], ['RecursiveSI/flint-nvfp4-gguf', 'flint-nvfp4.gguf', 'RecursiveSI/flint', true, '0.33.0', null, true]);
    // vLLM loads the file, and takes the config and tokenizer from <folder>/config (install.sh's third argument).
    const s = V.settingsOf(c, '/h/lol-vllm');
    assert.equal(s.modelPath, '/h/lol-vllm/hf/flint-nvfp4-gguf/flint-nvfp4.gguf');
    const argv = V.argvFor(e, s, 40, 32);   // Automatic people at once: 4 to start with (no measurement), so 32
    assert.deepEqual(V.flagMap(argv), {
        '--served-model-name': 'flint', '--max-model-len': '131072', '--max-num-seqs': '32', '--kv-cache-memory-bytes': String(40 * GIB),
        '--allowed-media-domains': 'lol-no-web-media.invalid',
        '--enable-prefix-caching': true, '--reasoning-parser': 'glm47', '--enable-auto-tool-choice': true, '--tool-call-parser': 'glm47',
        '--exclude-tools-when-tool-choice-none': true, '--hf-config-path': '/h/lol-vllm/hf/flint-nvfp4-gguf/config',
        '--tokenizer': '/h/lol-vllm/hf/flint-nvfp4-gguf/config', '--override-generation-config': { max_new_tokens: 32768 },
        // install.sh's copy of Flint's template whose answer opens a think block (vLLM's glm47 parser read an answer with
        // none as thinking: 3 of 6 short answers after a tool result came back empty; with it, 0 of 6).
        '--chat-template': '/h/lol-vllm/hf/flint-nvfp4-gguf/config/chat_template_open_think.jinja',
    });
    assert.ok(!V.argvFor(V.vllmEntry(defaultConfig()), V.settingsOf(defaultConfig(), '/h'), 40, 64).includes('--hf-config-path'), 'the others: their folder, as before');
    // A server started so is kept at the next start (adoption compares the file and the flags).
    assert.ok(V.adoptable(c, { argv: [s.modelPath, ...argv], port: 8100, minFreeGb: null }, { root: '/h/lol-vllm' }).ok);
    // The checklist and Use this: refused on an older vLLM, before anything stops (status.sh lists the folder by its GGUF).
    const st = (ver, vision = 0) => V.parseStatus(['home=/h', 'root=/h/lol-vllm', 'arch=x86_64', 'curl=/usr/bin/curl', 'cc=/usr/bin/gcc', `gpu=${PRO}, 97887, 95000, 12.0`,
        'disk_free_kb=500000000', `install=/h/lol-vllm ${ver}`, `model=flint-nvfp4-gguf 22400000 vision=${vision} native=262144 partial=0`,
        'model=Qwen3.6-35B-A3B-NVFP4 22880000 vision=1 native=262144 partial=0'].join('\n'));
    const OLD = 'Flint 40B-A2.5B · NVFP4 needs vLLM 0.33.0 or newer, and this computer has vLLM 0.30.0: press Update vLLM first.';
    assert.ok(V.problemsFrom({ platform: 'linux', arch: 'x64', st: st('0.30.0') }, c).problems.includes(OLD));
    assert.deepEqual(V.problemsFrom({ platform: 'linux', arch: 'x64', st: st('0.33.0') }, c).problems, []);
    const q = withFlint(); q.vllm.root = '/h/lol-vllm';
    assert.equal(V.applyChange(q, { model: 'flint' }, { st: st('0.30.0'), root: '/h/lol-vllm' }).error, OLD);
    // New enough, it is refused for what the check of its folder says: Flint does not read pictures (review 2026-12-21:
    // a model added by its name is known blind only on the disk). The same one-file model, seeing, is chosen.
    assert.equal(V.applyChange(q, { model: 'flint' }, { st: st('0.33.0'), root: '/h/lol-vllm' }).error, 'Flint 40B-A2.5B · NVFP4 does not read pictures, and every model this farm serves must. Add a model that sees images.');
    assert.deepEqual(V.applyChange(q, { model: 'flint' }, { st: st('0.33.0', 1), root: '/h/lol-vllm' }).patch, { model: 'flint' });
    assert.equal(V.tooOld(e, '0.34.1'), null); assert.equal(V.tooOld(e, '0.33.0'), null); assert.ok(V.tooOld(e, '0.32.9'));
    assert.equal(V.tooOld(V.vllmEntry(defaultConfig()), '0.20.0'), null, 'a model that names no version: never');
    // Its template has no thinking switch: the route drops it (enable_thinking false made the glm47 parser leave Flint's
    // <think> block in the answer, 6 titles of 6).
    assert.deepEqual(buildLitellmConfig(c).model_list[0].litellm_params.additional_drop_params, ['chat_template_kwargs']);
    // A Flint added by its name gets the generic flags since its built-in left (its family went with it); the panel
    // still downloads a config repo when an entry names one.
    assert.deepEqual(V.familyArgs('RecursiveSI/flint'), ['--enable-prefix-caching']);
    const upSrc = fs.readFileSync(path.join(__dirname, '..', 'src', 'commands', 'up.js'), 'utf8');
    assert.equal((upSrc.match(/configRepo: e(?: && e)?\.configRepo, openThink: (?:!!\(e && e\.openThink\)|e\.openThink)/g) || []).length, 2, 'Download and Install pass the config repo and the open-think copy');
});

test('vLLM list saved before a version changed a built-in\'s flags: the built-in runs with today\'s, the ones its seats were measured with (2026-11-21)', () => {
    const cur = defaultConfig().vllm.library;
    const q38 = cur.find((e) => e.id === 'qwen3.8-27b-nvfp4');
    // A file whose list was saved before night n° 10: Qwen3.8 without drafting and with its state in 32 bits.
    const before = q38.args.filter((a, i, all) => !['--speculative-config', '--mamba-ssm-cache-dtype'].includes(a) && !['--speculative-config', '--mamba-ssm-cache-dtype'].includes(all[i - 1]));
    const mine = { id: 'my-qwen38', label: 'My Qwen3.8', folder: 'Qwen3.8-27B-AWQ', args: ['--enable-prefix-caching'] };
    const saved = JSON.parse(JSON.stringify(cur.map((e) => (e.id === q38.id ? { ...e, args: before } : e)).concat([mine])));
    const c = ConfigSchema.parse({ vllm: { enabled: true, model: q38.id, library: saved } });
    assert.deepEqual(V.vllmEntry(c).args, q38.args, 'the farm\'s flags: drafting and the 16-bit state, which Automatic\'s 32 at 32k were measured with');
    assert.deepEqual(c.vllm.library.find((e) => e.id === 'my-qwen38').args, ['--enable-prefix-caching'], 'a model the operator added keeps its own');
    // A built-in's id on another checkpoint (the built-in removed, a folder of that name added) is not the built-in.
    const other = ConfigSchema.parse({ vllm: { library: [{ ...JSON.parse(JSON.stringify(q38)), repo: null, folder: 'x', args: before }], removed: [q38.id] } });
    assert.deepEqual(other.vllm.library[0].args, before);
    // Its note is today's too (review 2026-12-04: a saved list kept "the model Ollama serves by default" for Gemma 4 12B
    // after Ollama's default became gemma4:26b); a model the operator added keeps its own.
    const g12 = cur.find((e) => e.id === 'gemma-4-12b');
    const stale = JSON.parse(JSON.stringify(cur.map((e) => (e.id === g12.id ? { ...e, note: 'Google’s Gemma 4 12B, the model Ollama serves by default.' } : e)).concat([{ ...mine, note: 'mine' }])));
    const fresh = ConfigSchema.parse({ vllm: { library: stale } }).vllm.library;
    assert.equal(fresh.find((e) => e.id === g12.id).note, g12.note);
    assert.equal(fresh.find((e) => e.id === 'my-qwen38').note, 'mine');
    // An operator's own Qwen3.8 checkpoint gets the family's flags without drafting (it may have no MTP layer) and
    // without the 16-bit state (measured on NVIDIA's NVFP4 only).
    const fam = V.familyArgs('Qwen3.8-27B-AWQ');
    assert.ok(!fam.includes('--speculative-config') && !fam.includes('--mamba-ssm-cache-dtype') && fam.includes('--reasoning-parser'), fam.join(' '));
});

test('llama.cpp library saved by an Add or a Remove: its built-ins show this version\'s note, an added model keeps its own (review 2026-12-04)', () => {
    const cur = defaultConfig().llamacpp.library;
    const kxl = cur.find((e) => e.id === 'qwen3.8-27b-ud-q2_k_xl');
    const mine = { id: 'mine', label: 'Mine', url: 'https://huggingface.co/a/b/resolve/main/x.gguf', note: 'my note' };
    // Saved before Bonsai joined, with the K_XL note as it read then.
    const saved = JSON.parse(JSON.stringify(cur.filter((e) => !e.id.startsWith('ternary')).map((e) => (e.id === kxl.id ? { ...e, note: 'Highest quality of the three, and the only one that can use MTP — but it fills a 12 GB card.' } : e)).concat([mine])));
    const lib = ConfigSchema.parse({ llamacpp: { library: saved } }).llamacpp.library;
    assert.equal(lib.find((e) => e.id === kxl.id).note, kxl.note);
    assert.equal(lib.find((e) => e.id === 'mine').note, 'my note');
    assert.ok(!lib.some((e) => e.id.startsWith('ternary')), 'a built-in that joined after the save is still missing (plans ▸ 4)');
    // The same id on another file is not the built-in.
    const moved = ConfigSchema.parse({ llamacpp: { library: [{ ...kxl, url: 'https://huggingface.co/a/b/resolve/main/y.gguf', note: 'kept' }] } }).llamacpp.library;
    assert.equal(moved[0].note, 'kept');
});

test('vLLM list, Flint\'s memory (2026-11-03): what vLLM 0.33.0 measured per token, in bf16 only; Automatic never seats more than the pool holds', () => {
    const c = withFlint(); c.vllm.model = 'flint';
    const e = V.vllmEntry(c); const f = V.facts(e);
    assert.equal(e.catalog, 'flint');
    // 1,266,476 tokens in a 60 GiB pool (the catalog keeps it at 1 byte/element, like every model; Flint's flags have no fp8).
    assert.deepEqual([f.kvBytesPerToken, f.stateBytes], [50870, 0]);
    // The spike's 20 people at 62k and 40 at 30.2k fit that pool; at the full window, 19 and 38.
    assert.deepEqual([62000, 30200, 65536, 32768].map((ctx) => V.peopleFit(60, ctx, f)), [20, 41, 19, 38]);
    // Automatic: the measured 20 at 64k, capped by what the pool holds (fewer with document reading's memory kept aside).
    assert.deepEqual(V.seatsAuto(e, PRO, 65536, V.peopleFit(60, 65536, f)), { seats: 19, source: 'memory', label: '≥ 20' });
    assert.deepEqual(V.seatsAuto(e, PRO, 65536, V.peopleFit(51, 65536, f)), { seats: 16, source: 'memory', label: '≥ 20' });
    // The capacity page: Flint in bf16 whatever its toggle says (fp8 would count it twice), measured on the PRO 6000.
    const E = require('../src/capacity/estimator'); E.init(require('../src/capacity/catalog.json'), require('../src/capacity/measured.json'));
    const asFp8 = E.estimate('rtx-pro-6000-maxq', 'flint', { context: 65536, kvDtype: 'fp8' });
    assert.equal(asFp8.opts.kvDtype, 'bf16');
    assert.deepEqual(asFp8.people, E.estimate('rtx-pro-6000-maxq', 'flint', { context: 65536, kvDtype: 'bf16' }).people);
    assert.equal(E.estimate('rtx-pro-6000-ws', 'flint', { context: 62000 }).confidence, 'measured');
});

test('the capacity page: each catalog checkpoint is classed at the precision its format names (bytes per parameter counted on the whole model: Qwen4\'s 56.8B, 2026-12-15)', () => {
    const cat = require('../src/capacity/catalog.json');
    const E = require('../src/capacity/estimator'); E.init(cat, require('../src/capacity/measured.json'));
    // The name, read in this order: a mixed checkpoint (FP8 attention + FP4 experts, NVFP4 with a BF16 shared expert,
    // FP8 at load of BF16 weights) is classed by its lowest part, as its bytes per parameter class it.
    const named = (f) => (/FP4|INT4|Int4|int4|AWQ|GPTQ|W4A|Q4_|4-bit/.test(f) ? 4
        : /(^|[^A-Z])I?Q[123](_|\b)|PQ2|PTQ1/.test(f) ? 3 : /FP8|Q8_/.test(f) ? 8 : /BF16/.test(f) ? 16 : undefined);
    const wrong = [];
    for (const m of cat.models) for (const c of m.checkpoints) {
        const bits = E._internal.pickCheckpoint(m, Infinity, 0, c.format).bits;   // the page's own path
        if (named(c.format) === undefined) wrong.push(`${m.id} · ${c.format}: the name says no precision`);
        else if (bits !== named(c.format)) wrong.push(`${m.id} · ${c.format}: classed ${bits}-bit, named ${named(c.format)}-bit`);
    }
    assert.deepEqual(wrong, []);
    assert.ok(cat.models.reduce((n, m) => n + m.checkpoints.length, 0) >= 100, 'every checkpoint read');
});

test('vLLM sound: status.sh says which install has vLLM\'s sound extras; a model that hears gets Update vLLM without them', () => {
    const st = V.parseStatus(['home=/h', 'root=/h/lol-vllm', 'install=/h/lol-vllm 0.30.0', 'install=/h/other 0.30.0', 'audio=/h/other'].join('\n'));
    assert.deepEqual(st.installs.map((i) => [i.root, i.audio]), [['/h/lol-vllm', false], ['/h/other', true]]);
    const c = defaultConfig(); c.vllm.root = '/h/lol-vllm';
    const probe = (model, audio) => {
        c.vllm.model = model;
        const s = V.parseStatus(['home=/h', 'root=/h/lol-vllm', 'arch=x86_64', 'curl=/usr/bin/curl', 'cc=/usr/bin/gcc', 'gpu=NVIDIA RTX PRO 6000 Blackwell Workstation Edition, 97887, 90000, 12.0',
            'disk_free_kb=500000000', 'install=/h/lol-vllm 0.33.0', ...(audio ? ['audio=/h/lol-vllm'] : [])].join('\n'));
        return V.problemsFrom({ st: s, at: 1, platform: 'linux' }, c).warnings;
    };
    const SOUND = 'Gemma 4 12B · NVFP4 hears sound in a message, and the vLLM installed here cannot read sound yet: press Update vLLM (a few minutes; text and pictures work meanwhile).';
    assert.ok(probe('gemma-4-12b', false).includes(SOUND));
    assert.ok(!probe('gemma-4-12b', true).some((w) => /sound/.test(w)), 'with the extras: nothing');
    assert.ok(!probe('qwen3.6-35b-a3b', false).some((w) => /sound/.test(w)), 'a model that hears nothing: nothing');
    const p = loadPanel();
    const html = p(adminState({ backend: { engine: 'vllm', alias: 'a', model: 'a', contextLength: 65536, contextPerSlot: 65536, slots: 8 },
        vllm: { supported: true, installed: true, probe: { at: 1, oks: [], problems: [], warnings: [SOUND] }, library: [], phase: 'ready' } }));
    assert.ok(/cannot read sound yet[^<]*<button class="start" data-vinstall/.test(html), 'the warning carries Update vLLM');
    assert.ok(fs.readFileSync(path.join(__dirname, '..', 'vllm', 'install.sh'), 'utf8').includes('"vllm[audio]==$VER"'), 'install.sh installs them');
});

test('document reading beside vLLM: its model fits the memory kept for it, or the Performance card says so (§1.4, §7.6)', () => {
    assert.deepEqual(V.ocrFit({ sizeBytes: 7.6e9, reserveGib: 9 }), { gb: 8.1, fits: true }, 'gemma4:12b on disk + 1 GiB');
    assert.deepEqual(V.ocrFit({ sizeBytes: 17.7e9, reserveGib: 9 }), { gb: 17, fits: false }, 'production\'s qwen3.8:latest');
    assert.deepEqual(V.ocrFit({ sizeBytes: 7.6e9, vramBytes: 10.5 * GIB, reserveGib: 9 }), { gb: 11, fits: false }, 'loaded: what it holds in the GPU');
    assert.equal(V.ocrFit({ reserveGib: 9 }), null, 'unknown size: no verdict');
    const render = loadPanel();
    const vstate = (over) => adminState({ backend: { engine: 'vllm', alias: 'Qwen3.6', model: 'Qwen3.6', contextLength: 65536, contextPerSlot: 65536, slots: 48, slotsVerified: true },
        vllm: { ...vllmPanel(), ocrReserveGib: 9 }, ...over });
    const html = render(vstate({ ocrModel: 'qwen3.8:latest', ocrFits: false, ocrGb: 18.7 }));
    assert.ok(html.includes('Document reading uses qwen3.8:latest (18.7 GB), which does not fit the 9 GB kept for it beside vLLM: documents will read slowly. Download gemma4:12b in the Ollama section above; the farm then uses it.'), 'the warning with what to do');
    assert.ok(engSection(html, 'vllm').includes('Document reading uses qwen3.8:latest'), 'in the vLLM section\'s Performance');
    assert.ok(render(vstate({ ocrModel: 'gemma4:12b', ocrFits: false, ocrGb: 11 })).includes('documents will read slowly.</div>'), 'already gemma4:12b: no advice to download it');
    assert.ok(!render(vstate({ ocrModel: 'gemma4:12b', ocrFits: true, ocrGb: 8.1 })).includes('Document reading uses'));
    const upSrc = fs.readFileSync(path.join(__dirname, '..', 'src', 'commands', 'up.js'), 'utf8');
    assert.ok(/ocrFits: ocrSize \? ocrSize\.fits : null/.test(upSrc) && /reserveGib: config\.vllm\.ocrReserveGib/.test(upSrc), 'the admin state carries it');
});

// The vLLM part of /lol/admin/state as up.js vllmAdminState gives it: production's farm, adopted and ready.
function vllmPanel(over = {}) {
    const got = (e) => e.id === 'qwen3.6-35b-a3b' || e.id === 'gemma-4-12b';   // downloaded (Nemotron's place until 2026-12-18)
    const lib = defaultConfig().vllm.library.map((e, i) => ({ ...e, downloaded: got(e), partial: false, gbOnDisk: got(e) ? e.sizeGb : null, active: i === 0, generic: false }));
    return {
        enabled: true, supported: true, installed: true, version: '0.30.0', pinned: '0.30.0', root: '/home/me/lol-spike', distro: 'Ubuntu', port: 8100, hostDrive: 'C',
        probe: { at: Date.now(), oks: ['WSL is installed, with Ubuntu on WSL 2.', `Ubuntu sees the GPU: ${PRO} (96 GB).`, 'vLLM 0.30.0 is installed (in /home/me/lol-spike).'], problems: [], warnings: [] },
        alias: 'Qwen3.6', model: 'qwen3.6-35b-a3b', library: lib, foundFolders: [],
        contextLength: 65536, parallel: 'auto', parallelResolved: 48, maxNumSeqs: 'auto', maxNumSeqsResolved: 128, kvCacheGib: 'auto', kvResolvedGib: 50,
        phase: 'ready', phaseText: null, percent: null, adopted: false, bootError: null, poolTokens: 4313303, peopleFit: 65, guardLine: null, running: true,
        measured: V.measuredFor(defaultConfig().vllm.library[0], PRO), launchSettings: null,
        facts: V.facts(defaultConfig().vllm.library[0]), autoKvGib: 50, seatsAuto: { seats: 48, source: 'measured', label: '48' },
        cardGib: 95.6, unified: false, ocrReserveGib: 9, minFreeGb: null, installable: true, venvLink: false, installing: false, takeOver: null,
        ...over,
    };
}
const vllmBackend = { engine: 'vllm', alias: 'Qwen3.6', model: 'Qwen3.6 35B-A3B · NVFP4', contextLength: 65536, contextPerSlot: 65536, contextAuto: false, slots: 48, slotsVerified: true };
const vllmState = (v = {}, over = {}) => adminState({ backend: vllmBackend, vllm: vllmPanel(v), externalConfigured: false,
    capacity: { slots: 48, clients: 12, seats: [], seatIdleSec: 900, slotsVerified: true, unmanagedHosts: [], ollamaEnvAdvice: null }, ...over });
const ollamaWithVllm = (v = {}, over = {}) => adminState({ vllm: vllmPanel({ enabled: false, phase: null, running: false, adopted: false, ...v }), externalConfigured: false, ...over });

test('panel: one section per engine — Ollama, llama.cpp, vLLM in that order, External only while a developer configured one; each summary says its state; Serve with … in every section but the serving one (§7.1, §11.1-18, owner 2026-10-12)', async () => {
    const render = loadPanel();
    const ids = (html) => [...html.matchAll(/<details class="eng" id="eng-(\w+)"/g)].map((m) => m[1]);
    assert.deepEqual(ids(render(ollamaWithVllm())), ['ollama', 'llamacpp', 'vllm'], 'three sections, in this order');
    const ext = render(ollamaWithVllm({}, { externalConfigured: true }));
    assert.deepEqual(ids(ext), ['ollama', 'llamacpp', 'vllm', 'external'], 'four only while the file holds an external server');
    assert.ok(engSection(ext, 'external').includes('A server this farm does not run, set up by a developer.'));
    const html = render(ollamaWithVllm());
    // The summaries: the state and the one fact, readable with every section closed.
    assert.equal(engSummary(html, 'ollama'), 'Ollamaserving · 3 models · gemma4:12b default');
    assert.equal(engSummary(html, 'llamacpp'), 'llama.cppstandby · no model chosen');
    assert.equal(engSummary(html, 'vllm'), 'vLLMstandby · Qwen3.6 35B-A3B · NVFP4 chosen · about 2 minutes to start', 'ready to use');
    assert.ok(engSection(html, 'ollama').includes('Several models to choose from, for a few people at once.'));
    assert.ok(engSection(html, 'llamacpp').includes('One model, fastest. Quantised KV cache; speculative decoding (MTP) on quants that keep their MTP head.'));
    assert.equal(engSummary(render(ollamaWithVllm({ installed: false, probe: { at: 1, oks: [], problems: ['vLLM is not installed on this computer yet: press Install vLLM.'], warnings: [] } })), 'vllm'),
        'vLLMnot installed · Qwen3.6 35B-A3B · NVFP4 chosen', 'not set up');
    assert.equal(engSummary(render(ollamaWithVllm({ probe: { at: 1, oks: [], problems: ['No C compiler'], warnings: [] } })), 'vllm'), 'vLLMnot set up yet · Qwen3.6 35B-A3B · NVFP4 chosen');
    assert.equal(engSummary(render(ollamaWithVllm({ probe: null })), 'vllm'), 'vLLMstandby · open to check this computer', 'not checked yet: no guess');
    const unsup = render(ollamaWithVllm({ supported: false, probe: null }));
    assert.equal(engSummary(unsup, 'vllm'), 'vLLMcannot run on this computer · it needs an NVIDIA GPU on Linux, or Windows with WSL');
    assert.ok(/data-serve="vllm" disabled/.test(unsup), 'unsupported: Serve with vLLM is off');
    const noLc = render(ollamaWithVllm({}, { llamacppAvailable: false }));
    assert.equal(engSummary(noLc, 'llamacpp'), 'llama.cppcannot run on this computer');
    assert.ok(engSection(noLc, 'llamacpp').includes('Not available on this computer: there is no ready-made llama.cpp for it.') && /data-serve="llamacpp" disabled/.test(noLc));
    // The engine that serves: its state where vLLM is in its life (§1.5), the model and people at once; its dot.
    const vsum = (phase) => engSummary(render(vllmState({ phase })), 'vllm');
    assert.deepEqual(['ready', 'starting', 'stopped', 'guard', 'down'].map(vsum), ['serving', 'starting', 'stopped', 'stopped', 'not answering'].map((x) => `vLLM${x} · Qwen3.6 35B-A3B · NVFP4 · 48 at 64k`));
    const dot = (phase) => (/<summary>[\s\S]*?<span class="(dot[^"]*)"/.exec(engSection(render(vllmState({ phase })), 'vllm')) || [])[1];
    assert.deepEqual(['ready', 'starting', 'stopped'].map(dot), ['dot served', 'dot busy', 'dot bad'], 'green, amber, red');
    // Serve with …: not in the serving section; in the others, with what the switch costs, or why it cannot go ahead.
    const serves = (h) => [...h.matchAll(/data-serve="(\w+)"/g)].map((m) => m[1]);
    assert.deepEqual(serves(html), ['llamacpp', 'vllm'], 'Ollama serves: no Serve with Ollama');
    assert.ok(engSection(html, 'vllm').includes('data-serve="vllm"') && engSection(html, 'llamacpp').includes('data-serve="llamacpp"'), 'each in its own section');
    assert.ok(engSection(html, 'vllm').includes('Chat stops for about 2 minutes while vLLM loads the model (longer the very first time, while it prepares the GPU).') && !/data-serve="vllm" disabled/.test(html), 'set up: the cost, the button on');
    assert.ok(engSection(html, 'llamacpp').includes('Choose a model above first.') && /data-serve="llamacpp" disabled/.test(html), 'no model chosen: off');
    assert.deepEqual(serves(render(vllmState())), ['ollama', 'llamacpp']);
    assert.ok(engSection(render(vllmState()), 'ollama').includes('vLLM stops and Ollama loads its model: about a minute, and anyone connected waits.'));
    assert.ok(!/data-serve="\w+" disabled/.test(render(vllmState({}, { llamacpp: { enabled: false, alias: 'a', model: 'https://h/x.gguf', library: [{ id: 'x', label: 'X', url: 'https://h/x.gguf', downloaded: true }], contextLength: 'auto', parallel: 1 } }))), 'nothing blocks: all on');
    assert.ok(/data-serve="ollama" disabled/.test(render(vllmState({}, { job: { label: 'x', done: false } }))), 'not while a job runs');
    // Switching away from an external server is allowed (§1.2): its sections' buttons are live.
    const extServing = render(adminState({ backend: { engine: 'external', alias: 'a', model: 'm', baseUrl: 'http://127.0.0.1:8100/v1', contextLength: 65536, contextPerSlot: 65536, slots: 48, slotsVerified: false },
        externalConfigured: true, vllm: vllmPanel({ enabled: false, phase: null }) }));
    assert.ok(/data-serve="ollama">/.test(extServing) && /data-serve="vllm">/.test(extServing) && !extServing.includes('data-serve="external"'), 'not disabled under an external server');
    assert.equal(engSummary(extServing, 'external'), 'External serverserving · at http://127.0.0.1:8100/v1');
    assert.ok(extServing.includes('Serving through a server this farm does not run, at <b>http://127.0.0.1:8100/v1</b>. Its model, context and people at once are set where that server runs. To serve from this farm instead, press Serve in the Ollama, llama.cpp or vLLM section below.'));
    // What each switch costs, said before it (§7.1, §1.2).
    const sc = render.switchConfirm;
    assert.equal(sc(ollamaWithVllm(), 'vllm'), 'Switch to vLLM? Chat stops for about 2 minutes while vLLM loads the model (longer the very first time, while it prepares the GPU).');
    assert.equal(sc(vllmState(), 'ollama'), 'Switch to Ollama? vLLM stops and Ollama loads its model: about a minute, and anyone connected waits.');
    assert.equal(sc(vllmState(), 'llamacpp'), 'Switch to llama.cpp? vLLM stops and llama.cpp loads its model: about a minute, and anyone connected waits.');
    const extState = adminState({ backend: { engine: 'external', baseUrl: 'http://127.0.0.1:8100/v1' }, health: { gpu: { vramUsedGb: 75, vramTotalGb: 96 } }, vllm: vllmPanel() });
    assert.equal(sc(extState, 'ollama'), 'Switch to Ollama? Ollama loads its model: about a minute, and anyone connected waits. The server at http://127.0.0.1:8100/v1 keeps running and keeps its share of the GPU: Ollama gets only what is left (21 GB free now).');
    assert.equal(sc(extState, 'vllm'), 'Switch to vLLM? Chat stops for about 2 minutes while vLLM loads the model (longer the very first time, while it prepares the GPU). The server at http://127.0.0.1:8100/v1 keeps running and keeps its share of the GPU: vLLM gets only what is left (21 GB free now).');
    assert.equal(sc({ ...extState, backend: { engine: 'external', baseUrl: 'http://10.0.0.5:8000/v1' } }, 'ollama'), 'Switch to Ollama? Ollama loads its model: about a minute, and anyone connected waits.', 'another machine keeps its own GPU');
    // A press on Serve with … asks that question, then the same route as before the sections.
    for (const [state, to] of [[vllmState(), 'ollama'], [ollamaWithVllm(), 'vllm'], [extState, 'ollama']]) {
        const posts = []; const asked = [];
        const p = loadPanel({ fetch: async (url, o) => { posts.push([url, o && o.body ? JSON.parse(o.body) : null]); return { status: 200, json: async () => ({ ok: true }) }; }, confirm: (q) => { asked.push(q); return true; } });
        p(state);
        p.engineClick(state, to, { dataset: {} });
        await new Promise((r) => setTimeout(r, 10));
        assert.deepEqual(asked, [sc(state, to)], `the question, ${to}`);
        assert.deepEqual(posts.filter(([u]) => u !== '/lol/admin/state'), [['/lol/admin/backend', { engine: to }]], `the switch, ${to}`);
    }
    // A take-over offered (production before it, review 2026-10-07): a switch away still says the server keeps its
    // GPU share, and how to keep it serving instead; in the vLLM section the offer is the way, with nothing restarted.
    const offered = { ...extState, vllm: vllmPanel({ probe: null, takeOver: { root: '/r', running: true } }) };
    assert.equal(sc(offered, 'llamacpp'), 'Switch to llama.cpp? llama.cpp loads its model: about a minute, and anyone connected waits. The server at http://127.0.0.1:8100/v1 keeps running and keeps its share of the GPU: llama.cpp gets only what is left (21 GB free now). To keep it serving as this farm\'s own vLLM instead, press Let the farm run vLLM.');
    const off = render(offered);
    assert.equal(engSummary(off, 'vllm'), 'vLLMalready running on this computer · the farm can run it, as it runs now');
    assert.ok(engIsOpen(off, 'vllm') && engSection(off, 'vllm').includes('data-vtake') && !off.includes('data-serve="vllm"'), 'open by itself, the offer instead of Serve with vLLM');
    const posts = []; const asked = [];
    const p = loadPanel({ fetch: async (url, o) => { posts.push([url, o && o.body ? JSON.parse(o.body) : null]); return { status: 200, json: async () => ({ ok: true }) }; }, confirm: (q) => { asked.push(q); return true; } });
    p(offered);
    p.engineClick(offered, 'vllm', { dataset: {} });
    await new Promise((r) => setTimeout(r, 10));
    assert.deepEqual(asked, ['Let the farm run the vLLM already on this computer? It keeps the same model, name and settings and keeps running: nobody is interrupted.']);
    assert.deepEqual(posts.filter(([u]) => u !== '/lol/admin/state').map(([u]) => u), ['/lol/admin/vllm/take-over'], 'not a switch: the take-over');
    const upSrc = fs.readFileSync(path.join(__dirname, '..', 'src', 'commands', 'up.js'), 'utf8');
    assert.ok(/if \(want === 'vllm' && from === 'external' && takeOverOffer\) \{\s*return inJob \? \{ ok: false, error: '[^']+' \} : serialize\(\(\) => vllmTakeOverRun\(\)\);/.test(upSrc), 'the farm does the same for a switch asked any other way (inside a preset\'s Apply: the take-over is asked for first)');
    assert.ok(/return !\(engineOf\(config\) === 'vllm' && loopbackPort\(config\.external\.baseUrl\) === config\.vllm\.port\);/.test(upSrc), 'no External section pointing at the vLLM the farm runs');
});

test('panel: a GPU vLLM cannot use says so on its summary, before any check; its section closes and stays closed; the take-over on Linux says when vLLM starts (review 2026-10-07)', async () => {
    const render = loadPanel();
    const sub = (html) => engSummary(html, 'vllm');
    // The studio's RTX 4070 / 4080: what nvidia-smi showed at boot is enough to say it, with no offer to set it up.
    const small = sub(render(ollamaWithVllm({ probe: null, hostFit: { gb: 12, fits: false, needGb: 35 } })));
    assert.equal(small, "vLLMnot for this GPU · 12 GB; vLLM's models need about 35 GB: llama.cpp or Ollama is the engine for it");
    assert.ok(!/set up|check this computer/i.test(small), small);
    assert.equal(sub(render(ollamaWithVllm({ probe: { at: 1, oks: [], problems: ['x'], warnings: [], gpuTooSmall: true }, hostFit: null }))), 'vLLMnot for this GPU · llama.cpp or Ollama is the engine for it', 'the check says it too');
    assert.equal(sub(render(ollamaWithVllm({ probe: null, hostFit: null, noNvidia: true }))), 'vLLMno NVIDIA GPU found · open to check this computer');
    assert.equal(sub(render(ollamaWithVllm({ probe: null, hostFit: { gb: 96, fits: true, needGb: 35 } }))), 'vLLMstandby · open to check this computer', 'a PRO 6000: as before');
    // A section a person opened closes again, and stays closed through the rebuild (it showed a small GPU's red list on
    // every page when it could not); while vLLM serves it is open by itself.
    const p = loadPanel({ fetch: async () => ({ status: 200, json: async () => ({ ok: true }) }) });
    const s = ollamaWithVllm({ probe: { at: 1, oks: [], problems: ['This GPU has 12 GB: too little'], warnings: [], gpuTooSmall: true } });
    assert.ok(!engIsOpen(p(s), 'vllm'), 'closed until opened');
    p.toggle('vllm', true);
    assert.ok(engIsOpen(p(s), 'vllm') && engSection(p(s), 'vllm').includes('✗ This GPU has 12 GB: too little'), 'opened: its list');
    p.toggle('vllm', false);
    assert.ok(!engIsOpen(p(s), 'vllm'), 'closed again, through the rebuild');
    assert.ok(engIsOpen(render(vllmState()), 'vllm'), 'the engine: open');
    assert.ok(fs.readFileSync(path.join(__dirname, '..', 'src', 'admin', 'index.html'), 'utf8').includes("localStorage.setItem('lolEngineOpen', JSON.stringify(engOpen))"), 'kept in this browser');
    // On Linux (a DGX Spark) the take-over makes the boot service a no-op: before the click, the panel says vLLM then
    // starts with the farm, which the Farm app does at a desktop log-in.
    const LINUX = 'From then on vLLM starts when the farm starts, not by itself at boot: with the Farm app, that is when someone logs in to the desktop of this computer (Launch at login, in its settings).';
    const ext = (platform) => adminState({ backend: { engine: 'external', baseUrl: 'http://127.0.0.1:8100/v1' }, vllm: vllmPanel({ takeOver: { root: '/home/me/lol-vllm', running: true, platform } }) });
    assert.ok(render(ext('linux')).includes(LINUX));
    assert.ok(!render(ext('win32')).includes(LINUX));
    const asked = [];
    const q = loadPanel({ fetch: async () => ({ status: 200, json: async () => ({ ok: true }) }), confirm: (x) => { asked.push(x); return false; } });
    q(ext('linux')); q.engineClick(ext('linux'), 'vllm', { dataset: {} });
    assert.ok(asked[0] && asked[0].endsWith(LINUX), asked[0]);
});

test('panel: the llama.cpp section before the switch: the list, Use this choosing the model, then Serve with llama.cpp (owner 2026-10-09)', async () => {
    const Q = 'https://huggingface.co/u/Q-GGUF/resolve/main/Q-UD-Q2_K_XL.gguf';
    const G = 'https://huggingface.co/u/G-GGUF/resolve/main/G-Q4_K_M.gguf';
    const lib = [
        { id: 'q', label: 'Qwen UD-Q2_K_XL', url: Q, sizeGb: 11.2, mtp: true, note: '', downloaded: true },
        { id: 'g', label: 'Gemma Q4_K_M', url: G, sizeGb: 7.1, mtp: false, note: '', downloaded: false },
    ];
    const onOllama = adminState({ llamacpp: { enabled: false, running: false, alias: 'assistant', model: Q, library: lib, contextLength: 'auto', contextResolved: null, parallel: 1 } });
    const posts = []; const asked = [];
    const p = loadPanel({ fetch: async (url, o) => { posts.push([url, o && o.body ? JSON.parse(o.body) : null]); return { status: 200, json: async () => ({ ok: true }) }; }, confirm: (q) => { asked.push(q); return true; } });
    const html = p(onOllama);
    assert.ok(!engIsOpen(html, 'llamacpp'), 'closed on Ollama until opened');
    assert.equal(engSummary(html, 'llamacpp'), 'llama.cppstandby · Qwen UD-Q2_K_XL chosen', 'the summary names what the switch would serve');
    // Opening it asks nothing and switches nothing: it shows what the switch would serve.
    p.toggle('llamacpp', true);
    await new Promise((r) => setTimeout(r, 10));
    assert.deepEqual(asked, [], 'opening asks nothing');
    assert.deepEqual(posts.filter(([u]) => u !== '/lol/admin/state'), [], 'and switches nothing');
    const c = engSection(p(onOllama), 'llamacpp');
    assert.ok(engIsOpen(p(onOllama), 'llamacpp'), 'open, through the rebuild');
    assert.ok(c.includes('Ollama keeps serving meanwhile. Nothing changes for the people connected until you press <b>Serve with llama.cpp</b>.'), 'says the farm keeps serving until the switch');
    assert.ok(/Qwen UD-Q2_K_XL<\/div>[\s\S]*?<span class="badge on">chosen<\/span><span class="badge">downloaded<\/span><\/span>/.test(c), 'the chosen one, not "serving"');
    assert.ok(c.includes('data-lcuse="g"') && c.includes('>Use this</button>'), 'Use this on the other one');
    assert.ok(c.includes('id="lc-url"') && c.includes('id="lc-add"'), 'Add by link');
    assert.ok(c.includes('llama.cpp loads Qwen UD-Q2_K_XL: about a minute, and anyone connected waits.') && /data-serve="llamacpp">Serve with llama.cpp<\/button>/.test(c), 'Serve with llama.cpp, in its section, with what it costs');
    // The press: the question it always asked, then the switch.
    p.engineClick(onOllama, 'llamacpp', { dataset: {} });
    await new Promise((r) => setTimeout(r, 10));
    assert.deepEqual(asked, ['Switch to llama.cpp? llama.cpp loads Qwen UD-Q2_K_XL: about a minute, and anyone connected waits.']);
    assert.deepEqual(posts.filter(([u]) => u !== '/lol/admin/state'), [['/lol/admin/backend', { engine: 'llamacpp' }]]);
    // The chosen one not downloaded yet: Download (the same request downloads it).
    const notYet = adminState({ llamacpp: { ...onOllama.llamacpp, model: G } });
    const c2 = engSection(p(notYet), 'llamacpp');
    assert.ok(/data-lcuse="g"[^>]*>Download<\/button>/.test(c2), c2);
    assert.equal(engSummary(p(notYet), 'llamacpp'), 'llama.cppstandby · Gemma Q4_K_M chosen, to download');
    // The switch names the model it loads.
    assert.equal(p.switchConfirm(notYet, 'llamacpp'), 'Switch to llama.cpp? llama.cpp loads Gemma Q4_K_M, which it downloads first (7.1 GB): longer than a minute, and anyone connected waits.');
    assert.equal(p.switchConfirm(onOllama, 'llamacpp'), 'Switch to llama.cpp? llama.cpp loads Qwen UD-Q2_K_XL: about a minute, and anyone connected waits.');
    // While llama.cpp serves: open by itself, serving, no Serve with, its people and context in it.
    const serving = adminState({ backend: { engine: 'llama.cpp', alias: 'assistant', model: 'Q', contextLength: 32768, contextPerSlot: 32768, slots: 1 }, llamacpp: { ...onOllama.llamacpp, enabled: true, running: true } });
    const all3 = loadPanel()(serving);
    const c3 = engSection(all3, 'llamacpp');
    assert.ok(engIsOpen(all3, 'llamacpp') && c3.includes('<span class="badge on">serving</span>') && !c3.includes('data-serve') && !c3.includes('keeps serving meanwhile'), c3);
    assert.ok(c3.includes('id="slots-sel"') && c3.includes('id="ctx-sel"') && c3.includes('id="trade"') && c3.includes('<h2>Performance</h2>'), 'people, context and Performance in its section');
    assert.equal(engSummary(all3, 'llamacpp'), 'llama.cppserving · Qwen UD-Q2_K_XL');
    // The farm: Use this while another engine serves downloads and chooses (a job), never refused as "switch to it first".
    const upSrc = fs.readFileSync(path.join(__dirname, '..', 'src', 'commands', 'up.js'), 'utf8');
    assert.ok(!upSrc.includes('The llama.cpp backend is off'), 'no refusal while llama.cpp is off');
    assert.ok(/if \(!serving\) \{\s+return runJob\('model', `\$\{llamacpp\.isUrl\(url\) \? 'Downloading' : 'Choosing'\} \$\{label\}`/.test(upSrc), 'a download job (choosing, for a file already here), the engine that serves untouched');
    assert.ok(upSrc.includes('library: (config.llamacpp.library || []).map((e) => ({ ...e, downloaded: llamacpp.onDisk(e.url || e.path) })),'), 'the list says what is downloaded (or there, for a file by path)');
});

test('llamacpp.onDisk: every part of a split .gguf on disk, else false', () => {
    const lc = require('../src/llamacpp');
    const { ggufPathFor } = require('../src/ollama');
    // In a folder of its own, never the checkout's farm/.models (where a dev box keeps its real models; review 2026-11-05).
    const ST = require('../src/storage');
    const saved = ST.DEFAULT.gguf;
    const root = fs.mkdtempSync(path.join(os.tmpdir(), 'lol-ondisk-'));
    ST.DEFAULT.gguf = root;
    const one = 'https://example.invalid/lol-test-ondisk/a-x9q.gguf';
    const split = 'https://example.invalid/lol-test-ondisk/b-x9q-00001-of-00002.gguf';
    const put = (u) => { const f = ggufPathFor(u); fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, 'x'); };
    try {
        assert.equal(path.dirname(ggufPathFor(one)), root, 'the test writes in its own folder');
        assert.equal(lc.onDisk(one), false);
        put(one);
        assert.equal(lc.onDisk(one), true);
        put(split);
        assert.equal(lc.onDisk(split), false, 'part 2 missing');
        put(split.replace('00001-of', '00002-of'));
        assert.equal(lc.onDisk(split), true);
        assert.equal(lc.onDisk('not a url'), false);
    } finally { ST.DEFAULT.gguf = saved; fs.rmSync(root, { recursive: true, force: true }); }
});

test('llamacpp.nameClash: a new link whose file name another link already uses is refused (review 2026-11-05)', () => {
    const lc = require('../src/llamacpp');
    const qwen = 'https://huggingface.co/unsloth/Qwen-GGUF/resolve/main/model-Q4.gguf';
    const proj = 'https://huggingface.co/unsloth/Qwen-GGUF/resolve/main/mmproj-F16.gguf';
    const c = { llamacpp: { model: qwen, mmproj: proj, library: [{ id: 'q', url: qwen, mmproj: proj }, { id: 'p', path: 'C:\\models\\x.gguf', mmproj: null }] } };
    // Another repo, the same file names: the cached file would be the first one's.
    assert.match(lc.nameClash(c, ['https://huggingface.co/someone/Other-GGUF/resolve/main/model-Q4.gguf', null]), /a file named model-Q4\.gguf/);
    assert.match(lc.nameClash(c, ['https://huggingface.co/unsloth/Gemma-GGUF/resolve/main/gemma.gguf', 'https://huggingface.co/unsloth/Gemma-GGUF/resolve/main/mmproj-F16.gguf']), /mmproj-F16\.gguf/);
    // The same link again, a new name, or a path: nothing shared.
    assert.equal(lc.nameClash(c, [qwen, proj]), null, 'the same links are the same file');
    assert.equal(lc.nameClash(c, ['https://huggingface.co/someone/Other-GGUF/resolve/main/other.gguf', null]), null);
    assert.equal(lc.nameClash(c, ['C:\\models\\model-Q4.gguf']), null, 'a path is used where it is');
    // The shipped list has no clash of its own.
    const d = defaultConfig();
    for (const e of d.llamacpp.library) assert.equal(lc.nameClash(d, [e.url, e.mmproj]), null, e.id);
    // Both doors that take a new link ask it.
    const upSrc = fs.readFileSync(path.join(__dirname, '..', 'src', 'commands', 'up.js'), 'utf8');
    assert.equal((upSrc.match(/const clash = llamacpp\.nameClash\(config, \[llamacpp\.normalizeModelUrl\(url\), /g) || []).length, 2, 'addLibraryModel and setLlamacppModel {url}');
});

test('free memory is read until it stops rising, before a start sizes against it (review 2026-10-07)', async () => {
    const { untilSteady } = require('../src/systemInfo');
    const seq = (xs) => { let i = 0; return async () => xs[Math.min(i++, xs.length - 1)]; };
    assert.equal(await untilSteady(seq([20, 50, 80, 95, 95.1]), { gapMs: 1 }), 95, 'a vLLM stopped a moment ago gives its memory back');
    assert.equal(await untilSteady(seq([95, 95]), { gapMs: 1 }), 95, 'steady: one more read');
    assert.equal(await untilSteady(seq([null]), { gapMs: 1 }), null);
    assert.equal(await untilSteady(seq([10, 20, 30, 40, 50, 60, 70, 80]), { gapMs: 1, tries: 3 }), 40, 'at most `tries` more reads');
    const upSrc = fs.readFileSync(path.join(__dirname, '..', 'src', 'commands', 'up.js'), 'utf8');
    assert.ok(/if \(config\.vllm\.kvCacheGib === 'auto' && vllmProbe\.st\) \{\s+let first = true;\s+await untilSteady\(/.test(upSrc), 'a vLLM start with Automatic memory waits for it');
    assert.ok(upSrc.includes('const free = await untilSteady(gpuFreeGb);'), 'llama.cpp\'s too, through the same function');
});

test('`lol down` during a proxy bounce or a vLLM stop: the farm stops as asked, never restarts vLLM nor writes its runtime file back (review 2026-10-07)', () => {
    const upSrc = fs.readFileSync(path.join(__dirname, '..', 'src', 'commands', 'up.js'), 'utf8');
    assert.ok(upSrc.includes('if (wroteRecord && !recordMine()) return;'), 'saveRecord never writes it back');
    assert.ok(/function onVllmDown\(why, detail = null\) \{\s+if \(stopping \|\| vllmDownRunning \|\| engineOf\(config\) !== 'vllm'\) return;\s+if \(downAsked\(\)\) return;/.test(upSrc), 'a vLLM that stops after `lol down` is not restarted');
    assert.ok(upSrc.includes("if (!recordMine()) { restartingProxy = false; shutdown('lol down'); return false; }"), 'a bounce that lands after `lol down` stops the farm');
    // ...and the Apply that bounced it, going back to the previous settings, never starts a vLLM (or loads Ollama) on
    // the farm's way out: it would outlive the farm.
    assert.ok(/async function startVllm\([\s\S]{0,450}?if \(quitting\(\)\) return quitting\(\);\s+const dl = jobs\.downloading\(\);/.test(upSrc), 'no start while the farm stops');
    assert.ok(/if \(quitting\(\)\) return quitting\(\);\s+log\.step\(`vLLM: starting /.test(upSrc), 'nor right before the spawn');
    assert.ok(/async function fallbackToOllama\([^)]*\) \{\s+if \(stopping\) return false;/.test(upSrc), 'no fallback while the farm stops');
    // Ollama leaves the GPU before a start found in progress too (review 2026-10-07: the waitOnly path skipped it).
    assert.ok(/await evictOllama\(say\);\s+if \(!waitOnly\) \{/.test(upSrc), 'evicted before the waitOnly branch');
    // The Farm app's Stop says what a vLLM farm costs (review 2026-10-07).
    assert.ok(fs.readFileSync(path.join(__dirname, '..', '..', 'farm-app', 'renderer', 'app.js'), 'utf8').includes("confirm('Stop the farm? Everyone connected loses their chat mid-answer. A farm that serves with vLLM takes about 2 minutes to start again.')"));
});

test('panel: vLLM\'s line for each phase, its hero, and a start that fell back to Ollama (§1.5, §7.1)', () => {
    const render = loadPanel();
    const html = render(vllmState({ adopted: true }));
    assert.ok(html.includes('<div class="hero-meta">vLLM · Qwen3.6 35B-A3B · NVFP4</div>'));
    assert.ok(html.includes('48 people at once · 64k of context each · <b>12</b> connected now'));
    assert.ok(html.includes('vLLM was already running with these settings, so the farm kept it running.'), 'adopted');
    assert.ok(!render(vllmState()).includes('already running with these settings'), 'started by the farm: no line');
    assert.ok(render(vllmState({ phase: 'starting', phaseText: 'loading the model weights (2 of 3)' })).includes(
        'vLLM is starting: loading the model weights (2 of 3). About 2 minutes, longer the first time. Until it is ready, people connected see “Starting vLLM”, and a message sent meanwhile is answered that the model is starting, to try again in about 2 minutes.'));
    // What clients show is the job's own label (review 2026-10-07): a switch or an Apply is not "Starting vLLM".
    for (const label of ['Switching to vLLM', 'Applying the farm settings']) {
        assert.ok(render(vllmState({ phase: 'starting', phaseText: 'starting vLLM' }, { job: { kind: 'backend', label, message: 'x', done: false } })).includes(`people connected see “${label}”`), label);
    }
    // An unplanned restart: the farm says it is unhealthy, so clients see a problem and may leave.
    assert.ok(render(vllmState({ phase: 'restarting', phaseText: 'capturing GPU graphs' })).includes(
        '<div class="warnline">vLLM stopped unexpectedly and is starting again: capturing GPU graphs. About 2 minutes. Until it is ready nobody can chat here: people connected see a problem on this farm and may move to another one, and a message sent meanwhile is answered to try again later.</div>'));
    assert.ok(render(vllmState({ phase: 'stopped' })).includes('<div class="warnline">vLLM is stopped, so nobody can chat. Press Start vLLM below, or switch to another engine.</div>'));
    // A vLLM that could not serve and did not stop either: the farm stays on it, stopped, and says why.
    const stuck = 'vLLM could not start: x. The farm could not stop what is left of it (vLLM did not stop: it is still running), so it does not start Ollama beside it: press Start vLLM to try again, or switch to another engine.';
    assert.ok(render(vllmState({ phase: 'stopped', phaseText: stuck })).includes(`<div class="warnline">${stuck}</div>`));
    const guard = 'vLLM was stopped because this computer was running out of memory (6 GB left; it stops below 8 GB, before the GPU gets stuck at a slow speed). Close what is using the memory, then press Start vLLM.';
    assert.ok(render(vllmState({ phase: 'guard', phaseText: guard })).includes(`<div class="warnline">${guard}</div>`));
    assert.ok(render(vllmState({ phase: 'down' })).includes('vLLM is not answering. The farm is checking it.'));
    // Fell back: Ollama serves, with vLLM's reason, once.
    const failed = render(ollamaWithVllm({ phase: 'failed', bootErrorRan: true, bootError: 'vLLM could not start: vLLM ran out of GPU memory while starting. Lower GPU memory for conversations or the context.' }));
    assert.ok(failed.includes('<div class="warnline">vLLM could not start: vLLM ran out of GPU memory while starting. Lower GPU memory for conversations or the context. The farm serves with Ollama for now. Fix the cause (vLLM\'s log below says more), then switch back to vLLM.</div>'), failed.slice(0, 600));
    // vLLM never ran (the boot's check, or a start that stopped at its check): its log says nothing about it, the
    // checklist does (verifier, 2026-10-08); with nothing on the checklist, neither is named.
    const missing = 'vLLM is not installed on this computer yet: press Install vLLM.';
    const never = render(ollamaWithVllm({ bootError: missing, probe: { at: 1, oks: [], problems: [missing], warnings: [] } }));
    assert.ok(never.includes(`<div class="warnline">vLLM could not start: ${missing.slice(0, -1)}. The farm serves with Ollama for now. Fix the cause (the checklist in the vLLM section below says what is missing), then switch back to vLLM.</div>`), never.slice(0, 600));
    assert.ok(!never.includes('log below says more'));
    const portTaken = render(ollamaWithVllm({ phase: 'failed', bootError: 'vLLM could not start: Another program uses port 8100, maybe a vLLM started outside the farm. Stop it, then press Start vLLM.' }));
    assert.ok(portTaken.includes('The farm serves with Ollama for now. Fix the cause, then switch back to vLLM.</div>'), portTaken.slice(0, 600));
    const upSrc0 = fs.readFileSync(path.join(__dirname, '..', 'src', 'commands', 'up.js'), 'utf8');
    // The farm says which: a failure once vLLM ran (its start, a crash while it served), not one at the check.
    assert.ok(upSrc0.includes('ok: false, code: r.code, portIsOthers, ran: true,') && upSrc0.includes("{ portIsOthers: !!r.portIsOthers, ran: !!r.ran }")
        && upSrc0.includes('(the second time, ${why}).`, { ran: true });') && upSrc0.includes('vllmBootError = reason; vllmBootErrorRan = ran;')
        && upSrc0.includes('bootError: vllmBootError, bootErrorRan: vllmBootErrorRan,'));
    // vLLM that stopped working while it served (twice in 5 minutes) is not "could not start", and says it in plain
    // words (the live test read "(the second time, its process ended (status 0))").
    const crashed = render(ollamaWithVllm({ phase: 'failed', bootErrorRan: true, bootError: 'vLLM stopped working twice in 5 minutes (the second time, it shut down by itself).' }));
    assert.ok(crashed.includes('<div class="warnline">vLLM stopped working twice in 5 minutes (the second time, it shut down by itself). The farm serves with Ollama for now.'), crashed.slice(0, 600));
    assert.ok(!crashed.includes('could not start') && !/status \d/.test(crashed));
    assert.ok(upSrc0.includes("onVllmDown('it shut down by itself', `status ${code}`);") && upSrc0.includes('`vLLM stopped working twice in 5 minutes (the second time, ${why}).`'), 'the farm writes it so; the status goes to its log only');
    assert.ok(engIsOpen(failed, 'vllm') && engSection(failed, 'vllm').includes('data-vlog'), 'its section opens by itself, with the log');
    assert.equal(engSummary(failed, 'vllm'), 'vLLMcould not start · the farm serves with Ollama for now');
    assert.ok(!render(adminState({ backend: { engine: 'llama.cpp', alias: 'a', model: 'm', contextLength: 8192, contextPerSlot: 8192, slots: 1 }, vllm: vllmPanel({ bootError: 'x', enabled: false }) })).includes('The farm serves with Ollama for now'), 'only while Ollama serves');
});

test('panel: the vLLM section — the checklist, Install only when not installed, Download / Use this / Remove by state, Start, Stop, the log, the take-over offer (§7.2, §9.2, §11.1-18)', () => {
    const render = loadPanel();
    const card = (html) => engSection(html, 'vllm');
    assert.ok(!engIsOpen(render(ollamaWithVllm()), 'vllm'), 'closed while another engine serves and nobody opened it');
    const c = card(render(vllmState()));
    assert.ok(c.includes('vLLM is an engine made for serving many people at once on a big NVIDIA GPU. On Windows it runs inside WSL, the Linux that comes with Windows. The farm installs it, starts it and stops it.'));
    assert.ok(c.includes('<div class="meta">✓ WSL is installed, with Ubuntu on WSL 2.</div>'), 'what is in place, muted');
    assert.ok(c.includes('data-vcheck') && c.includes('Check again'));
    assert.ok(!c.includes('data-vinstall'), 'installed: no Install');
    // The list: the one serving, one downloaded (Use this, Remove), one to download.
    assert.ok(/Qwen3\.6 35B-A3B · NVFP4<\/div>[\s\S]*?<span class="badge on">serving<\/span><span class="badge">downloaded<\/span><\/span>/.test(c), 'serving + downloaded, no buttons');
    assert.ok(c.includes('data-vuse="gemma-4-12b"') && c.includes('data-vrm="gemma-4-12b"'), 'downloaded: Use this and Remove');
    assert.ok(c.includes('data-vdl="qwen3.8-27b-nvfp4"') && !c.includes('data-vuse="qwen3.8-27b-nvfp4"'), 'not downloaded: Download, no Use this');
    // A download uses vLLM's own tools: no Download before vLLM is installed (review 2026-10-07: it failed, then said
    // "press Download again"); and no Install where nothing can run (a GPU too small, no C compiler).
    assert.ok(!card(render(vllmState({ installed: false, version: null }))).includes('data-vdl='), 'not installed: no Download');
    const upSrc = fs.readFileSync(path.join(__dirname, '..', 'src', 'commands', 'up.js'), 'utf8');
    assert.ok(upSrc.includes("installable: !!(st && st.gpu && st.curl && st.cc && ['x86_64', 'aarch64'].includes(st.arch) && pr && !pr.gpuTooSmall),"));
    assert.ok(upSrc.includes("if (!vllmProbe.st.installs.some((i) => i.root === target.root)) return { ok: false, error: 'vLLM is not installed on this computer yet: press Install vLLM first.' };"), 'and the farm refuses one');
    assert.equal(V.downloadFailure({ kind: 'noinstall', error: 'x' }, 'a/b'), 'vLLM is not installed on this computer yet: press Install vLLM first.');
    assert.ok(!c.includes('data-vrm="qwen3.6-35b-a3b"') && !c.includes('data-vdl="qwen3.6-35b-a3b"'), 'the one serving cannot be removed');
    assert.ok(c.includes('data-files="9.3"'), 'Remove knows how much it can delete');
    assert.ok(c.includes('Stop vLLM') && !c.includes('Start vLLM'), 'ready: Stop');
    assert.ok(card(render(vllmState({ phase: 'stopped' }))).includes('Start vLLM') && !card(render(vllmState({ phase: 'stopped' }))).includes('Stop vLLM'), 'stopped: Start');
    assert.ok(!/data-vstart|data-vstop/.test(card(render(vllmState({ phase: 'starting' })))), 'starting: neither (the job bar stops it)');
    assert.ok(c.includes('vLLM\'s own log, for when something goes wrong. It does not record conversations, but an error line can quote a few words of a reply.') && c.includes('Show the log'));
    assert.ok(c.includes('the name of a model on Hugging Face (owner/name), made for vLLM. Adding only remembers it: press Download, then Use this.') && c.includes('placeholder="nvidia/Qwen3.6-35B-A3B-NVFP4"'));
    // Not installed yet, on a computer that can run it: the problems, then Install with what it downloads.
    const fresh = vllmPanel({ installed: false, version: null, phase: null, enabled: false,
        probe: { at: 1, oks: ['WSL is installed, with Ubuntu on WSL 2.'], problems: ['vLLM is not installed on this computer yet: press Install vLLM.'], warnings: [] },
        library: vllmPanel().library.map((e) => ({ ...e, downloaded: false, gbOnDisk: null })) });
    const f = card(render(adminState({ vllm: fresh, download: { kind: 'download', label: 'x', done: false, about: 'nope' } })));
    assert.ok(f.includes('<div class="warnline">✗ vLLM is not installed on this computer yet: press Install vLLM.</div>'), 'what blocks it');
    assert.ok(f.includes('data-vinstall disabled'), 'one download at a time');
    assert.ok(!engIsOpen(render(adminState({ vllm: fresh })), 'vllm'), 'nobody opened it, nothing downloading: closed');
    // The section opens by itself while a download of its own runs (or once a person opened it); here a download runs.
    assert.ok(engIsOpen(render(adminState({ vllm: fresh, download: { kind: 'download', label: 'x', done: false, about: 'nope' } })), 'vllm'), 'open by itself');
    assert.ok(!engIsOpen(render(adminState({ vllm: fresh, download: { kind: 'move', label: 'Moving the models', done: false } })), 'vllm'), 'not for a move of the models');
    const withDl = card(render(adminState({ vllm: fresh, download: { kind: 'download', label: 'Downloading Fake', done: false, about: 'qwen3.6-35b-a3b' } })));
    assert.ok(withDl.includes('Downloads vLLM 0.30.0 (about 8 GB) and Qwen3.6 35B-A3B · NVFP4 (23.4 GB) into Ubuntu, in /home/me/lol-spike. About 45 minutes on a typical connection. The farm keeps serving while it downloads; a stopped download keeps the files it finished.'), withDl);
    assert.ok(withDl.includes('<span class="badge">downloading</span>') && !withDl.includes('data-vdl="qwen3.6-35b-a3b"') && !withDl.includes('data-vrm="qwen3.6-35b-a3b"'), 'the row being downloaded');
    // An older vLLM: said, with Update; an install started earlier: said, with Stop it.
    const older = card(render(vllmState({ version: '0.29.0', probe: { at: 1, oks: [], problems: ['A download started earlier is still running. Wait for it, or stop it here.'], warnings: ['vLLM 0.29.0 is installed; this farm was tested with 0.30.0.'] } })));
    assert.ok(/⚠ vLLM 0\.29\.0 is installed; this farm was tested with 0\.30\.0\. <button class="start" data-vinstall[^>]*>Update vLLM<\/button>/.test(older), older);
    assert.ok(/✗ A download started earlier is still running\. Wait for it, or stop it here\. <button class="stop" data-cancel="download"[^>]*>Stop it<\/button>/.test(older));
    // A model of no known family; a folder on disk not in the list.
    const custom = card(render(vllmState({ library: [...vllmPanel().library, { id: 'mistral', label: 'Mistral', repo: 'm/Mistral', args: ['--enable-prefix-caching'], downloaded: false, partial: true, gbOnDisk: 3, active: false, generic: true }], foundFolders: [{ folder: 'old-model', gb: 12 }] })));
    assert.ok(custom.includes('Not one of the measured models: answers work, but tools and thinking may not show until a developer adds its settings.'));
    assert.ok(custom.includes('<span class="badge">partly downloaded</span>') && custom.includes('data-vdl="mistral"'), 'partly downloaded: Download finishes it');
    assert.ok(custom.includes('Also on this computer: old-model (12 GB)') && custom.includes('data-vfolder="old-model"'));
    // Unsupported, and not checked yet.
    assert.ok(card(render(vllmState({ supported: false, probe: null }))).includes('✗ Not available on this computer: vLLM needs an NVIDIA GPU on Linux, or Windows with WSL.'));
    assert.ok(card(render(vllmState({ probe: null }))).includes('Checking this computer…'));
    // The take-over offer (§9.2; the next slice makes the farm fill it).
    const to = render(adminState({ backend: { engine: 'external', alias: 'Qwen3.6', model: 'm', baseUrl: 'http://127.0.0.1:8100/v1', contextLength: 65536, contextPerSlot: 65536, slots: 48 }, externalConfigured: true,
        vllm: vllmPanel({ enabled: false, phase: null, takeOver: { root: '/home/me/lol-spike', running: true } }) }));
    assert.ok(engIsOpen(to, 'vllm') && engSection(to, 'vllm').includes('<h2>vLLM on this computer</h2>') && to.includes('The vLLM this farm routes to runs on this computer, from /home/me/lol-spike. The farm can run it itself: then you change its model, people and context here, and it starts and stops with the farm. It keeps the same model, name and settings and keeps running: nobody is interrupted.') && to.includes('Let the farm run vLLM'));
    assert.ok(render(adminState({ vllm: vllmPanel({ takeOver: { root: '/r', running: false } }) })).includes('and starts it now: about 2 minutes, during which nobody can chat.'));
    assert.ok(!render(vllmState()).includes('vLLM on this computer'), 'nothing to take over: no block');
    // The panel's requests for these buttons reach routes that exist.
    const panelSrc = fs.readFileSync(path.join(__dirname, '..', 'src', 'admin', 'index.html'), 'utf8');
    const srvSrc = fs.readFileSync(path.join(__dirname, '..', 'src', 'selfServer.js'), 'utf8');
    for (const r of ['vllm/check', 'vllm/install', 'vllm/download', 'vllm/library/add', 'vllm/library/remove', 'vllm/stop', 'vllm/start', 'job/cancel', 'vllm/log']) {
        assert.ok(panelSrc.includes(`/lol/admin/${r}`) && srvSrc.includes(`/lol/admin/${r}`), r);
    }
});

test('panel: vLLM\'s rows, its trade line and the Apply text; Apply asks the farm first and confirms only a restart (§7.1, §5.6)', async () => {
    const render = loadPanel();
    const html = render(vllmState());
    const sel = (id) => (new RegExp(`<select id="${id}" data-orig="([^"]*)">([\\s\\S]*?)</select>`).exec(html) || []).slice(1);
    const [slotsOrig, slotsOpts] = sel('slots-sel');
    assert.equal(slotsOrig, 'auto');
    assert.ok(slotsOpts.includes('<option value="auto" selected>Automatic — 48, measured on this card</option>'));
    assert.deepEqual([...slotsOpts.matchAll(/value="(\d+)"/g)].map((m) => Number(m[1])), [1, 2, 4, 8, 12, 16, 24, 32, 48, 64, 96, 128]);
    assert.ok(render(vllmState({ seatsAuto: { seats: 10, source: 'memory' } })).includes('Automatic — 10, what the memory holds'));
    assert.ok(render(vllmState({ seatsAuto: { seats: 4, source: 'default' } })).includes('Automatic — 4 to start with'));
    assert.ok(html.includes('people who can write to the model at the same time. They share the GPU, so each reply slows as more write at once; past this number one more person is refused until a seat frees, when its holder has been idle for the time set under Access.'));
    const [ctxOrig, ctxOpts] = sel('ctx-sel');
    assert.equal(ctxOrig, '65536');
    assert.deepEqual([...ctxOpts.matchAll(/value="(\d+)"/g)].map((m) => Number(m[1])), [8192, 16384, 32768, 65536, 131072, 262144]);
    assert.ok(ctxOpts.includes('256k tokens — everything this model can read'));
    assert.ok(html.includes('the longest conversation or document one person can use. A longer context means fewer people fit in the GPU\'s memory.'));
    const [kvOrig, kvOpts] = sel('kv-sel');
    assert.equal(kvOrig, 'auto');
    assert.ok(kvOpts.includes('Automatic — what the GPU has free, less the model, 9 GB for document reading and a safety margin (now 50 GB)'));
    assert.deepEqual([...kvOpts.matchAll(/value="(\d+)"/g)].map((m) => Number(m[1])), [16, 24, 32, 40, 50, 60, 70, 80], 'all below the 95.6 GB card');
    assert.ok(render(vllmState({ unified: true, minFreeGb: 8, cardGib: 119, autoKvGib: 27 })).includes('Automatic — from what the computer has free, less the model, 9 GB for document reading and a safety margin, keeping 8 GB so it cannot run out (now 27 GB)'));
    // Every share it keeps is named, speech to text's too (review 2026-11-05).
    assert.ok(render(vllmState({ embedReserveGib: 1.5, sttReserveGib: 2 })).includes('less the model, 9 GB for document reading, 1.5 GB for document search, 2 GB for speech to text and a safety margin'));
    assert.ok(html.includes('memory vLLM keeps for everyone\'s conversations. Automatic is worked out again at each start.'));
    assert.ok(html.includes('the name chats are bound to; Open WebUI\'s menu shows the model itself. Renaming takes a few seconds; vLLM keeps running.'));
    // The trade line, as configured: vLLM's own count of whole conversations, and what was measured.
    assert.ok(html.includes('Each person gets <b>64k</b> of context. The memory for conversations holds <b>65</b> people at that size. Measured on this card with this model: 48 at 64k when everyone writes at once, ≥ 64 in normal use.'), html.slice(html.indexOf('id="trade"'), html.indexOf('id="trade"') + 500));
    assert.ok(html.includes('Open WebUI reads attached documents whole.'));
    // Edited: worked out from the model's memory per person; a set number past what was measured, or past what fits.
    const edit = (slots, ctx, kv) => {
        render.el('#slots-sel').value = String(slots); render.el('#ctx-sel').value = String(ctx); render.el('#kv-sel').value = String(kv);
        render.el('#ctx-sel').onchange();
        return render.el('#trade').innerHTML;
    };
    const e80 = edit(80, 65536, 'auto');
    assert.ok(e80.includes('After Apply, each person gets <b>64k</b>'), e80);
    assert.ok(e80.includes('The memory for conversations holds <b>67</b> people at that size.'), '50 GiB at 64k, worked out: 67 (§6; vLLM itself said 65.82x)');
    assert.ok(e80.includes('<div class="warnline">More people than measured on this card: when everyone writes at once, replies may slow below a comfortable reading speed.</div>'));
    assert.ok(e80.includes('<div class="warnline">The memory holds only 67 people at 64k: past that, vLLM makes people wait. Lower the people or the context, or give it more memory.</div>'));
    assert.ok(!edit('auto', 131072, 'auto').includes('warnline">More people'), 'Automatic never goes past what was measured');
    assert.ok(edit('auto', 131072, 'auto').includes('Measured on this card with this model: 24 at 128k when everyone writes at once, 32 in normal use.'), 'another context: its own measurement (vLLM 0.33.0, 2026-11-20)');
    // One fits: one person, as perf.js says it, never "1 people" (seen on a scratch farm, 2026-12-05).
    const one = render(vllmState({ parallel: 2, contextLength: 16384, peopleFit: 1 }));
    assert.ok(one.includes('The memory for conversations holds <b>one person</b> at that size.'), one.slice(one.indexOf('id="trade"'), one.indexOf('id="trade"') + 400));
    assert.ok(one.includes('The memory holds only one person at 16k: past that, vLLM makes people wait.'));
    assert.ok(!/\b1 people\b|<b>1<\/b> people/.test(one));
    const e16 = edit(4, 16384, 16);
    assert.ok(e16.includes('<b>16k</b>') && e16.includes('the 8 most relevant passages') && e16.includes('Every connected Open WebUI restarts once'), e16);
    // A card and model nobody measured: said, with the estimator (the owner's question (c)).
    const nm = render(vllmState({ measured: null }));
    assert.ok(nm.includes('Not measured on this card with this model: start with fewer people and watch Performance, below. <a class="plan" href="/lol/capacity" target="_blank" rel="noopener">Plan capacity ↗</a> estimates it.'));
    assert.ok(html.includes('Changes above apply together. A new context, memory or model restarts vLLM: about 2 minutes during which nobody can chat. The name, the password and people at once apply in a few seconds, up to a point for people: many more can restart vLLM too, and Apply asks first when it would.'), 'never "people in a few seconds" alone: 48 → 80 restarts vLLM (review 2026-10-07)');
    assert.ok(render(adminState()).includes('Changes above apply together — one restart for all of them (on Ollama, people served at once waits for a farm restart).'), 'Ollama keeps its own, and says what waits for a farm restart');

    // Apply on vLLM: a dry run first; the confirm only when it restarts; nothing sent when the operator says no.
    for (const [restart, answer, sends] of [[true, false, 0], [true, true, 1], [false, false, 1]]) {
        const calls = []; const asked = [];
        const p = loadPanel({
            fetch: async (url, o) => { const body = o && o.body ? JSON.parse(o.body) : null; calls.push([url, body]); return { status: 200, json: async () => (body && body.dryRun ? { ok: true, dryRun: true, restart, changes: ['80 people at once'] } : { ok: true, started: true }) }; },
            confirm: (q) => { asked.push(q); return answer; },
        });
        p(vllmState());
        for (const id of ['#name-in', '#idle-sel', '#ctx-sel', '#kv-sel', '#sec-in']) { p.el(id).value = ''; p.el(id).dataset.orig = ''; }
        p.el('#slots-sel').value = '80'; p.el('#slots-sel').dataset.orig = 'auto';
        await p.el('#settings-apply').onclick();
        await new Promise((r) => setTimeout(r, 10));
        const applies = calls.filter(([u, b]) => u === '/lol/admin/apply' && !b.dryRun);
        assert.deepEqual(calls[0], ['/lol/admin/apply', { slots: 80, dryRun: true }], 'the dry run goes first, with the number');
        assert.deepEqual(asked, restart ? ['Apply now? vLLM restarts: about 2 minutes during which nobody can chat.'] : [], `restart ${restart}`);
        assert.equal(applies.length, sends, `restart ${restart}, answer ${answer}`);
        if (sends) assert.deepEqual(applies[0][1], { slots: 80 });
    }
});

test('panel sections: the serving one opens by itself, and again when the engine changes; the others keep what the person chose, through the 5 s rebuild (owner 2026-10-12)', () => {
    const p = loadPanel();
    const open = (html) => ['ollama', 'llamacpp', 'vllm'].filter((id) => engIsOpen(html, id));
    const onOllama = ollamaWithVllm();
    assert.deepEqual(open(p(onOllama)), ['ollama'], 'the serving one, alone');
    assert.deepEqual(open(p(onOllama)), ['ollama'], 'the same after a rebuild');
    p.toggle('ollama', false);
    p.toggle('llamacpp', true);
    assert.deepEqual(open(p(onOllama)), ['llamacpp'], 'what the person chose, kept through the rebuild, the serving one too');
    // A switch to vLLM: its section opens; llama.cpp stays open, Ollama stays closed (both the person's choice).
    assert.deepEqual(open(p(vllmState())), ['llamacpp', 'vllm']);
    p.toggle('vllm', false);
    assert.deepEqual(open(p(vllmState())), ['llamacpp'], 'the serving one closed by the person stays closed while it serves');
    // Back to Ollama (a fallback, a switch): Ollama opens again, whatever was chosen for it before.
    assert.deepEqual(open(p(onOllama)), ['ollama', 'llamacpp']);
    // The rendered state carries what the toggle handler compares a click against (a toggle the render caused is no click).
    assert.ok(/<details class="eng" id="eng-ollama" data-eng="ollama" data-open="1" open>/.test(p(onOllama)) && /id="eng-vllm" data-eng="vllm" data-open="0">/.test(p(onOllama)));
    const src = fs.readFileSync(path.join(__dirname, '..', 'src', 'admin', 'index.html'), 'utf8');
    assert.ok(src.includes("if (d.open === (d.dataset.open === '1')) return;") && src.includes("d.addEventListener('toggle'"), 'only a person\'s click is kept');
    // The summary is a <summary>: a button for the keyboard and screen readers; the focus it had comes back after the rebuild.
    assert.ok(/<summary><h2 class="ename">vLLM<\/h2>/.test(p(onOllama)));
    assert.ok(src.includes('const refocus = focusKeyOf(document.activeElement);') && src.includes("if (a.tagName === 'SUMMARY' && a.parentElement && a.parentElement.id)"));
    // A11Y-01: rows share their action. The focus stays on the same row, even once its Stop became Offer.
    const body = src.slice(src.indexOf('function focusKeyOf(a) {'), src.indexOf('const isLoopback ='));
    const keyOf = new Function('app', 'CSS', body + '; return focusKeyOf;')({ contains: () => true }, { escape: (x) => x });
    const btn = (attrs, dataset = {}) => ({ tagName: 'BUTTON', attributes: Object.entries(attrs).map(([name, value]) => ({ name, value })), dataset });
    assert.equal(keyOf(btn({ class: 'stop', 'data-pact': 'disable', 'data-id': 'stt' }, { pact: 'disable', id: 'stt' })), 'button[data-pact][data-id="stt"]');
    assert.equal(keyOf(btn({ 'data-act': 'stop', 'data-id': 'gemma4:12b' }, { act: 'stop', id: 'gemma4:12b' })), 'button[data-act][data-id="gemma4:12b"]');
    assert.equal(keyOf(btn({ 'data-olrm': 'gemma4:12b' }, {})), 'button[data-olrm="gemma4:12b"]', 'a button with no data-id keeps its value');
    assert.ok(src.includes('aria-label="Disable ${esc(p.label || k)}"') && src.includes('aria-label="Stop ${esc(m.id)}"'), 'and a screen reader hears which row (A11Y-21)');
});

test('panel: Access holds what every engine shares (the name users see, the idle seat, the password), the serving section its people and context, and the ONE Apply still sends every field (owner 2026-10-12)', async () => {
    const render = loadPanel();
    const lcServing = adminState({
        backend: { engine: 'llama.cpp', alias: 'assistant', model: 'q.gguf', contextLength: 65536, contextPerSlot: 32768, contextAuto: false, kvUnified: true, slots: 2, slotsVerified: true },
        llamacpp: { enabled: true, running: true, alias: 'assistant', library: [], contextLength: 65536, contextResolved: 65536, parallel: 2 },
        requiresKey: true,
    });
    for (const [state, id] of [[lcServing, 'llamacpp'], [vllmState(), 'vllm'], [adminState(), 'ollama']]) {
        const html = render(state);
        const acc = accessCard(html);
        for (const needle of ['<h2>Access</h2>', 'id="idle-sel"', 'id="sec-in"', 'id="settings-apply"', 'Name chats use']) assert.ok(acc.includes(needle), `${id}: Access has ${needle}`);
        for (const needle of ['id="slots-sel"', 'id="ctx-sel"', 'id="kv-sel"', 'id="trade"']) assert.ok(!acc.includes(needle), `${id}: ${needle} is not in Access`);
        const sec = engSection(html, id);
        for (const needle of ['id="slots-sel"', 'id="ctx-sel"', 'id="trade"', '<h2>People and context</h2>']) assert.ok(sec.includes(needle), `${id}: ${needle} in its section`);
        assert.ok(html.indexOf('id="eng-vllm"') < html.indexOf('id="access"'), 'Access under the three sections');
        for (const other of ['ollama', 'llamacpp', 'vllm'].filter((x) => x !== id)) assert.ok(!engSection(html, other).includes('id="slots-sel"'), `${id} serves: nothing to set in ${other}`);
    }
    assert.ok(accessCard(render(lcServing)).includes('id="name-in"') && accessCard(render(vllmState())).includes('id="name-in"'), 'llama.cpp and vLLM: the one served name');
    assert.ok(!render(adminState()).includes('id="name-in"') && accessCard(render(adminState())).includes('<b>Rename</b> on its row, in the Ollama section above'), 'Ollama: each model\'s own name, on its row');
    assert.ok(accessCard(render(lcServing)).includes('id="sec-clear"'), 'Remove the password, there too');
    assert.ok(engSection(render(adminState()), 'ollama').includes('They apply with <b>Apply changes</b>, at the end of Access below.'), 'the section points at the one Apply');

    // Apply gathers the fields of both places, as before: llama.cpp (no dry run), then vLLM (its dry run first).
    const fill = (p, vals) => {
        for (const id of ['#name-in', '#slots-sel', '#ctx-sel', '#kv-sel', '#idle-sel', '#sec-in']) { p.el(id).value = ''; p.el(id).dataset.orig = ''; }
        for (const [id, [value, orig]] of Object.entries(vals)) { p.el(id).value = value; p.el(id).dataset.orig = orig; }
    };
    let calls = [];
    const fetchFn = async (url, o) => { const body = o && o.body ? JSON.parse(o.body) : null; calls.push([url, body]); return { status: 200, json: async () => (body && body.dryRun ? { ok: true, dryRun: true, restart: false } : { ok: true, started: true }) }; };
    const p = loadPanel({ fetch: fetchFn, confirm: () => true });
    p(lcServing);
    fill(p, { '#name-in': ['Tutor', 'assistant'], '#slots-sel': ['4', '2'], '#ctx-sel': ['32768', '65536'], '#idle-sel': ['120', '900'], '#sec-in': ['s3cret', ''] });
    await p.el('#settings-apply').onclick();
    await new Promise((r) => setTimeout(r, 10));
    assert.deepEqual(calls.filter(([u]) => u === '/lol/admin/apply'), [['/lol/admin/apply', { name: 'Tutor', slots: 4, seatIdleSec: 120, password: 's3cret', context: 32768 }]], 'one Apply, every field');
    calls = [];
    const q = loadPanel({ fetch: fetchFn, confirm: () => true });
    q(vllmState());
    fill(q, { '#name-in': ['Tutor', 'Qwen3.6'], '#slots-sel': ['32', 'auto'], '#ctx-sel': ['32768', '65536'], '#kv-sel': ['40', 'auto'], '#idle-sel': ['120', '900'], '#sec-in': ['s3cret', ''] });
    await q.el('#settings-apply').onclick();
    await new Promise((r) => setTimeout(r, 10));
    const want = { name: 'Tutor', slots: 32, kvCacheGib: 40, seatIdleSec: 120, password: 's3cret', context: 32768 };
    assert.deepEqual(calls.filter(([u]) => u === '/lol/admin/apply'), [['/lol/admin/apply', { ...want, dryRun: true }], ['/lol/admin/apply', want]], 'vLLM: the dry run, then the same fields');
});

test('panel: the job bar and the download bar, each with Stop when it can stop (§7.3)', () => {
    const render = loadPanel();
    const html = render(vllmState({ phase: 'starting' }, {
        job: { kind: 'engine', label: 'Starting vLLM', message: 'loading the model weights (2 of 3)', percent: 67, done: false, cancellable: true, startedAt: Date.now() - 50000 },
        download: { kind: 'download', label: 'Downloading Nemotron', message: 'downloading Nemotron — 12 of 21.6 GB', percent: 55, bytes: 12e9, total: 21.6e9, bytesPerSec: 30e6, etaSec: 320, done: false, cancellable: true, about: 'nemotron-3.5-lightning', startedAt: Date.now() - 400000 },
    }));
    const bars = html.split('<div class="jobbar').slice(1).map((x) => x.split('<div class="card">')[0]);
    assert.equal(bars.length, 2, 'two bars');
    assert.ok(bars[0].includes('<b>Starting vLLM</b>') && bars[0].includes('loading the model weights (2 of 3) · 67%') && bars[0].includes('data-cancel="job"'), bars[0]);
    assert.ok(bars[0].includes('running for 50s'));
    assert.ok(bars[1].includes('<b>Downloading Nemotron</b>') && bars[1].includes('data-cancel="download"') && bars[1].includes('<b>12.0 GB</b> of 21.6 GB · 30 MB/s · about 5 min left'), bars[1]);
    // A vLLM download's bytes can sit still for minutes and jump (the live test): its bar always shows the time it ran.
    assert.ok(bars[1].includes('about 5 min left · running for 6m'), bars[1]);
    const done = render(vllmState({}, { job: { label: 'Starting vLLM', done: true, ok: false, error: 'Stopped. vLLM is not running: press Start vLLM.', cancellable: false },
        download: { label: 'Downloading Nemotron', done: true, ok: false, error: 'Stopped. Press Download again to go on: the files it finished are kept.', cancellable: false } }));
    assert.ok(done.includes('Stopped. vLLM is not running: press Start vLLM.') && done.includes('Stopped. Press Download again to go on: the files it finished are kept.'));
    assert.ok(!done.includes('data-cancel="job"') && !done.includes('data-cancel="download"'), 'finished: no Stop');
    assert.ok(!render(vllmState({}, { job: { label: 'Applying the farm settings', message: 'x', done: false, cancellable: false } })).includes('data-cancel'), 'a job that cannot stop halfway has no Stop');
    // The page polls every second while either runs.
    assert.ok(/lastState\.download && !lastState\.download\.done/.test(fs.readFileSync(path.join(__dirname, '..', 'src', 'admin', 'index.html'), 'utf8')));
});

// D10: no text a person reads names a config file or key — not the panel, not an admin error, not a job result.
const D10_NEEDLES = ['lol.config.json', 'external.', 'binDir', 'enabled=', '.parallel'];
// The string literals of a source's lines that are not comments and not log lines (the terminal and farm.log are
// for whoever runs the farm by hand; the README documents the keys).
function personStrings(src) {
    const out = [];
    src.split('\n').forEach((line, i) => {
        const t = line.trim();
        if (/^(\/\/|\*|\/\*)/.test(t) || /\blog\.(warn|err|info|ok|step|plain)\(|console\.(log|warn|error)\(/.test(line)) return;
        const code = line.replace(/\/\/ .*$/, '').replace(/\$\{[^}]*\}/g, '');
        for (const m of code.matchAll(/'((?:[^'\\]|\\.)*)'|"((?:[^"\\]|\\.)*)"|`((?:[^`\\]|\\.)*)`/g)) out.push({ line: i + 1, text: m[1] ?? m[2] ?? m[3] });
    });
    return out;
}
test('D10: no text a person reads names a config file or key — the panel in every engine and vLLM phase, and every admin result in the sources (§11.1-18)', () => {
    const render = loadPanel();
    const states = [
        adminState(), adminState({ llamacppAvailable: false, llamacppBootError: 'Not available on this computer: there is no ready-made llama.cpp for it. The farm serves with Ollama.' }),
        adminState({ backend: { engine: 'llama.cpp', alias: 'a', model: 'm', contextLength: 65536, contextPerSlot: 65536, slots: 1 }, llamacpp: { enabled: true, alias: 'a', library: [], contextLength: 'auto', contextResolved: 65536, parallel: 1 } }),
        adminState({ backend: { engine: 'external', alias: 'a', model: 'm', baseUrl: 'http://127.0.0.1:8100/v1', contextLength: 65536, contextPerSlot: 65536, slots: 48, slotsVerified: false }, externalConfigured: true }),
        ...['ready', 'starting', 'restarting', 'stopping', 'stopped', 'guard', 'down'].map((phase) => vllmState({ phase, adopted: phase === 'ready' })),
        ollamaWithVllm({ phase: 'failed', bootError: 'vLLM could not start: it stopped.' }),
        vllmState({ probe: { at: 1, oks: [], problems: ['vLLM is not installed on this computer yet: press Install vLLM.'], warnings: ['vLLM 0.29.0 is installed; this farm was tested with 0.30.0.'] }, installed: false }),
        vllmState({ supported: false }), vllmState({ takeOver: { root: '/r', running: true } }), vllmState({}, { ocrFits: false, ocrModel: 'qwen3.8:latest', ocrGb: 17 }),
        vllmState({ takenOver: { root: '/r', platform: 'win32', undo: true } }), vllmState({ takenOver: { root: '/r', platform: 'linux', undo: false } }),
    ];
    for (const s of states) {
        const html = render(s);
        for (const n of D10_NEEDLES) assert.ok(!html.includes(n), `the panel shows "${n}" for ${s.backend.engine}/${s.vllm && s.vllm.phase}: …${html.slice(Math.max(0, html.indexOf(n) - 80), html.indexOf(n) + 40)}…`);
    }
    // Every string the farm can hand the panel (an admin error, a job result, a warning) and the panel's own texts.
    const files = ['src/commands/up.js', 'src/perf.js', 'src/llamacpp.js', 'src/vllm.js', 'src/seats.js', 'src/admin/index.html'];
    const hits = [];
    for (const f of files) {
        for (const { line, text } of personStrings(fs.readFileSync(path.join(__dirname, '..', f), 'utf8'))) {
            for (const n of D10_NEEDLES) if (text.includes(n)) hits.push(`${f}:${line} "${text.slice(0, 90)}"`);
        }
    }
    assert.deepEqual(hits, [], `config wording a person would read:\n${hits.join('\n')}`);
});

test('docs: no control character but tab, line feed and carriage return — a Windows path whose backslashes a tool ate turns \\f and \\v into them (review 2026-10-07)', () => {
    const root = path.join(__dirname, '..', '..');
    if (!fs.existsSync(path.join(root, 'docs'))) return 'skip';   // a farm-only copy (the Farm app ships farm/ alone)
    const files = fs.readdirSync(path.join(root, 'docs'), { recursive: true }).filter((f) => f.endsWith('.md')).map((f) => path.join('docs', f))
        .concat(['farm/README.md', 'CLAUDE.md']);
    assert.ok(files.includes(path.join('docs', 'archive', 'PRO6000_VLLM_SWITCH.md')), 'PRO6000_VLLM_SWITCH.md moved: update this path');
    const bad = [];
    for (const f of files) {
        fs.readFileSync(path.join(root, f), 'utf8').split('\n').forEach((l, i) => { if (/[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]/.test(l)) bad.push(`${f}:${i + 1}`); });
    }
    assert.deepEqual(bad, []);
    // The production rollback's path, as PowerShell needs it.
    assert.ok(fs.readFileSync(path.join(root, 'docs', 'archive', 'PRO6000_VLLM_SWITCH.md'), 'utf8').includes('$cfg = "$env:APPDATA\\LlmOnLan Farm\\farm\\lol.config.json"'));
});

test('admin routes for vLLM: install, the list, the log, the take-over and its Undo, all behind the token, each reaching its control (§3.6)', async () => {
    const http = require('http');
    const seen = [];
    const control = new Proxy({}, { get: (_, k) => (k === 'then' ? undefined : (...a) => { seen.push([k, ...a]); return { ok: true, k }; }) });
    const srv = startSelfServer({ httpPort: 0, host: '127.0.0.1', getSnapshot: () => ({}), control, adminToken: 'tok' });
    await new Promise((r) => srv.once('listening', r));
    const port = srv.address().port;
    const call = (method, p, body, tok = 'tok') => new Promise((resolve) => {
        const data = body ? JSON.stringify(body) : null;
        const req = http.request({ host: '127.0.0.1', port, method, path: p, headers: { ...(tok ? { authorization: `Bearer ${tok}` } : {}), ...(data ? { 'content-type': 'application/json' } : {}) } }, (res) => {
            let b = ''; res.on('data', (c) => { b += c; }); res.on('end', () => resolve({ status: res.statusCode, json: JSON.parse(b) }));
        });
        req.end(data || undefined);
    });
    try {
        for (const [p, body, k, args] of [
            ['/lol/admin/vllm/install', {}, 'vllmInstall', []],
            ['/lol/admin/vllm/library/add', { repo: 'Qwen/Qwen3-0.6B' }, 'vllmLibraryAdd', [{ repo: 'Qwen/Qwen3-0.6B' }]],
            ['/lol/admin/vllm/library/remove', { id: 'x', deleteFiles: true }, 'vllmLibraryRemove', [{ id: 'x', deleteFiles: true }]],
            ['/lol/admin/apply', { model: 'nemotron-3.5-lightning', dryRun: true }, 'applyFarmSettings', [{ model: 'nemotron-3.5-lightning', dryRun: true }]],
            ['/lol/admin/backend', { engine: 'vllm' }, 'setBackend', ['vllm']],
            ['/lol/admin/vllm/take-over', {}, 'vllmTakeOver', []],
            ['/lol/admin/vllm/take-over/undo', {}, 'vllmUndoTakeOver', []],
        ]) {
            assert.equal((await call('POST', p, body, null)).status, 401, `${p} needs the token`);
            seen.length = 0;
            const r = await call('POST', p, body);
            assert.equal(r.status, 200, p);
            assert.deepEqual(seen, [[k, ...args]], p);
        }
        assert.equal((await call('GET', '/lol/admin/vllm/log?lines=50', null, null)).status, 401);
        seen.length = 0;
        assert.equal((await call('GET', '/lol/admin/vllm/log?lines=50')).status, 200);
        assert.deepEqual(seen, [['vllmLog', '50']]);
    } finally { srv.close(); }
});

// ---- "Let the farm run vLLM": the take-over (docs/archive/plans/VLLM_MANAGED_PLAN.md §9) ------------------------------------------
// status.sh as it reads production's operator-run vLLM (pgid 401, ~/lol-spike, :8100), its argv from serve.sh itself.
function prodStatus(over = {}) {
    const root = '/home/ateliernum/lol-spike';
    return {
        home: '/home/ateliernum', root, distro: 'Ubuntu', arch: 'x86_64', gpu: { name: PRO, totalGib: 95.59, freeGib: 20.8, cap: 12 },
        installs: [{ root, version: '0.30.0', link: false }], models: [{ folder: 'Qwen3.6-35B-A3B-NVFP4', gb: 23.4, vision: true, native: 262144, partial: false }],
        running: { pgid: 401, port: 8100, minFreeGb: null, managedArgs: null, argv: serveShArgv(root), ready: true },
        found: [{ root, port: 8100, pgid: 401 }], guardLine: null, installing: null, managed: false, ...over,
    };
}
// A raw lol.config.json as the farm reads it (every default filled in).
const loadConfigFrom = (raw) => ConfigSchema.parse(JSON.parse(JSON.stringify(raw)));
function prodExternalConfig() {
    const c = defaultConfig();
    Object.assign(c.external, PROD_EXTERNAL);
    return c;
}

test('take-over, golden: production\'s operator-run vLLM becomes the farm\'s with the same model, name and settings, kept running, the routing unchanged apart from its key (§9.3, §11.1-7)', () => {
    const plan = V.takeOverPlan(prodExternalConfig(), prodStatus(), 8100, { answering: true });
    assert.ok(plan, 'offered');
    assert.deepEqual({ ...plan, block: undefined }, { root: '/home/ateliernum/lol-spike', distro: 'Ubuntu', port: 8100, running: true, ready: true, pgid: 401, block: undefined, resolved: { kvGib: 50, maxNumSeqs: 128, seats: 48 } });
    assert.deepEqual(plan.block, {
        enabled: true, root: '/home/ateliernum/lol-spike', distro: 'Ubuntu', port: 8100, alias: 'Qwen3.6', model: 'qwen3.6-35b-a3b',
        contextLength: 65536, parallel: 48, kvCacheGib: 50, maxNumSeqs: 'auto', minFreeGb: 'auto', extraArgs: [],
    }, 'no copy of the list: the measured entry is the one it runs');
    // What the farm then runs with (the block in a file, parsed) routes as production's external engine did.
    const managed = loadConfigFrom({ vllm: plan.block });
    assert.equal(toYaml(buildLitellmConfig(managed)).replace('api_key: sk-lol-vllm', 'api_key: sk-lol-external'), toYaml(buildLitellmConfig(prodExternalConfig())));
    assert.deepEqual(V.adoptable(managed, prodStatus().running, { gpuName: PRO }), { ok: true, resolved: { kvGib: 50, maxNumSeqs: 128, seats: 48 }, diff: [] });
    // The DGX Spark's unit: the last value of a repeated flag, its memory guard.
    const unit = fs.readFileSync(path.join(__dirname, '..', 'vllm', 'lol-vllm.service'), 'utf8');
    const extra = /^ExecStart=\S+ \S+serve\.sh (.*)$/m.exec(unit)[1].split(/\s+/);
    const root = '/home/me/lol-vllm';
    const spark = prodStatus({ root, distro: null, gpu: { name: 'NVIDIA GB10', totalGib: null, freeGib: null, cap: 12.1 }, installs: [{ root, version: '0.30.0' }],
        running: { pgid: 7, port: 8100, minFreeGb: 8, argv: [...serveShArgv(root), ...extra], ready: true }, found: [{ root, port: 8100, pgid: 7 }] });
    const sc = prodExternalConfig(); sc.external.parallel = 8;
    const sp = V.takeOverPlan(sc, spark, 8100, { answering: true });
    assert.deepEqual([sp.block.kvCacheGib, sp.block.maxNumSeqs, sp.block.minFreeGb, sp.block.extraArgs, 'distro' in sp.block, sp.resolved.maxNumSeqs], [58, 'auto', 8, [], false, 32]);
});

test('take-over: what it keeps from the server, and when it offers nothing (§9.1, §9.3)', () => {
    const c = prodExternalConfig();
    const withArgs = (more, over = {}) => prodStatus({ running: { ...prodStatus().running, argv: [...prodStatus().running.argv, ...more] }, ...over });
    // A flag the measured entry does not have, or another value for one it has: kept, last.
    let p = V.takeOverPlan(c, withArgs(['--enforce-eager', '--tool-call-parser', 'hermes']), 8100, { answering: true });
    assert.deepEqual(p.block.extraArgs, ['--tool-call-parser', 'hermes', '--enforce-eager']);
    assert.ok(V.adoptable(loadConfigFrom({ vllm: p.block }), withArgs(['--enforce-eager', '--tool-call-parser', 'hermes']).running, { gpuName: PRO }).ok);
    // Another reply limit than the farm's: kept as it runs.
    p = V.takeOverPlan(c, withArgs(['--override-generation-config', '{"max_new_tokens": 8192}']), 8100, { answering: true });
    assert.deepEqual(p.block.extraArgs, ['--override-generation-config', '{"max_new_tokens":8192}']);
    // Another request cap than Automatic gives: a number.
    p = V.takeOverPlan(c, withArgs(['--max-num-seqs', '64']), 8100, { answering: true });
    assert.deepEqual([p.block.maxNumSeqs, p.resolved.maxNumSeqs], [64, 64]);
    // Another presence penalty, and a folder of another name: the entry is copied with them, and a note.
    const cp = prodExternalConfig(); cp.external.presencePenalty = 1.0;
    const st = prodStatus(); st.running.argv[0] = '/home/ateliernum/lol-spike/hf/qwen36'; st.models = [{ folder: 'qwen36', gb: 23, partial: false }];
    p = V.takeOverPlan(cp, st, 8100, { answering: true });
    const e = p.block.library.find((x) => x.id === 'qwen3.6-35b-a3b');
    assert.deepEqual([e.folder, e.presencePenalty, p.block.library.length], ['qwen36', 1.0, 5]);
    assert.match(e.note, /Kept as it ran when the farm took it over\.$/);
    assert.equal(toYaml(buildLitellmConfig(loadConfigFrom({ vllm: p.block }))).replace('api_key: sk-lol-vllm', 'api_key: sk-lol-external'), toYaml(buildLitellmConfig(cp)), 'the same routing');
    // A hand-set server declared blind (`external.vision` false, its default): the entry is never marked blind, so it
    // stays in the list at the next start (2026-12-18): the built-in keeps its own vision; a new one is the checkpoint's.
    const cb = prodExternalConfig(); cb.external.vision = false;
    const eb = V.takeOverPlan(cb, prodStatus(), 8100, { answering: true }).block;
    const ebe = (eb.library || cb.vllm.library).find((x) => x.id === 'qwen3.6-35b-a3b');
    assert.equal(ebe.vision, true);
    assert.ok(loadConfigFrom({ vllm: { ...eb, library: eb.library || cb.vllm.library } }).vllm.library.some((x) => x.id === 'qwen3.6-35b-a3b'), 'still in the list after a restart');
    // A model the list does not have: a new entry with its family's flags.
    const nst = prodStatus(); nst.running.argv = nst.running.argv.map((a) => (a === 'qwen3.6-35b-a3b' ? 'my-qwen' : a));
    const nc = prodExternalConfig(); nc.external.model = 'my-qwen';
    p = V.takeOverPlan(nc, nst, 8100, { answering: true });
    assert.deepEqual([p.block.model, p.block.library.length, p.block.library[5].id, p.block.library[5].folder, p.block.library[5].vision], ['my-qwen', 6, 'my-qwen', 'Qwen3.6-35B-A3B-NVFP4', true]);
    // Nothing to offer.
    const none = (why, st2, port = 8100, answering = true, cfg = c) => assert.equal(V.takeOverPlan(cfg, st2, port, { answering }), null, why);
    none('no install in that root', prodStatus({ installs: [] }));
    none('a serve.sh on that port from another root', prodStatus({ found: [{ root: '/home/x/other', port: 8100, pgid: 900 }] }));
    none('the server checks a key the farm would not send', withArgs(['--api-key', 'secret']));
    none('a flag the farm adds that the server runs without', prodStatus({ running: { ...prodStatus().running, argv: prodStatus().running.argv.filter((a, i, all) => a !== '--enable-prefix-caching') } }));
    none('a served name that cannot be a model id', prodStatus({ running: { ...prodStatus().running, argv: prodStatus().running.argv.map((a) => (a === 'qwen3.6-35b-a3b' ? 'Qwen 3.6' : a)) } }));
    none('a model outside the root\'s hf folder', prodStatus({ running: { ...prodStatus().running, argv: ['/mnt/models/qwen', ...prodStatus().running.argv.slice(1)] } }));
    none('the external server is on another port than this serve.sh', prodStatus(), 8000, true);
    none('this root runs a server on another port', prodStatus(), 8000, false);
    // Nothing runs: offered when this root has the model, to start it; never when something else answers there.
    const idle = prodStatus({ running: null, found: [] });
    p = V.takeOverPlan(c, idle, 8100, { answering: false });
    assert.equal(p.running, false);
    assert.deepEqual(p.block, { enabled: true, root: '/home/ateliernum/lol-spike', distro: 'Ubuntu', port: 8100, alias: 'Qwen3.6', model: 'qwen3.6-35b-a3b', contextLength: 65536, parallel: 48 },
        'what the farm declared; the rest stays the farm\'s own (Automatic), since nothing runs to keep');
    none('something that is not a serve.sh answers on that port', idle, 8100, true);
    none('the model is not downloaded', prodStatus({ running: null, found: [], models: [{ folder: 'Qwen3.6-35B-A3B-NVFP4', gb: 3, partial: true }] }), 8100, false);
});

test('take-over in the file: a copy first, the vllm block in, the external block out, every other key kept; Undo puts the copy back byte for byte (§9.3, §9.4, §11.1-15)', () => {
    const { takeOverFile, undoTakeOverFile, BACKUP_SUFFIX } = require('../src/configFile');
    const dir = fs.mkdtempSync(path.join(require('os').tmpdir(), 'lol-takeover-'));
    try {
        const p = path.join(dir, 'lol.config.json');
        const original = '{\n    "name": "Studio",\n  "proxy": { "port": 4000, "masterKey": "pw" },\n  "external": ' + JSON.stringify(PROD_EXTERNAL) + ',\n  "llamacpp": { "enabled": false, "alias": "x" }\n}\n';
        fs.writeFileSync(p, original);
        const plan = V.takeOverPlan(prodExternalConfig(), prodStatus(), 8100, { answering: true });
        const r = takeOverFile(p, plan.block);
        assert.deepEqual(r, { ok: true, backup: p + BACKUP_SUFFIX, error: null });
        assert.equal(fs.readFileSync(p + BACKUP_SUFFIX, 'utf8'), original, 'the copy is the file as it was');
        const now = JSON.parse(fs.readFileSync(p, 'utf8'));
        assert.deepEqual(Object.keys(now), ['name', 'proxy', 'llamacpp', 'vllm']);
        assert.deepEqual([now.name, now.proxy, now.llamacpp], ['Studio', { port: 4000, masterKey: 'pw' }, { enabled: false, alias: 'x' }]);
        assert.deepEqual(now.vllm, plan.block);
        assert.equal(engineOf(loadConfigFrom(now)), 'vllm', 'the next farm start serves vLLM');
        assert.deepEqual(undoTakeOverFile(p), { ok: true, error: null });
        assert.equal(fs.readFileSync(p, 'utf8'), original, 'byte for byte');
        assert.ok(!fs.existsSync(p + BACKUP_SUFFIX), 'the copy is used up');
        assert.equal(undoTakeOverFile(p).ok, false, 'no copy: nothing to put back');
        assert.equal(fs.readFileSync(p, 'utf8'), original);
        assert.equal(takeOverFile(path.join(dir, 'missing.json'), plan.block).ok, false, 'no file: nothing written');
        // A farm that served llama.cpp before the external server (review 2026-10-07): its llama.cpp left on in the
        // file would start beside vLLM at the next farm start. The take-over writes one engine on, as a switch does.
        const both = original.replace('"enabled": false, "alias": "x"', '"enabled": true, "alias": "x"');
        fs.writeFileSync(p, both);
        assert.equal(takeOverFile(p, plan.block).ok, true);
        const after = JSON.parse(fs.readFileSync(p, 'utf8'));
        assert.deepEqual([after.llamacpp, after.vllm.enabled, 'external' in after], [{ enabled: false, alias: 'x' }, true, false]);
        assert.equal(engineOf(loadConfigFrom(after)), 'vllm');
        assert.equal(undoTakeOverFile(p).ok && fs.readFileSync(p, 'utf8'), both, 'Undo: llama.cpp on again, as it was');
    } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});

test('panel: after the take-over, what changed and Undo while it is possible; the routes exist (§9.2, §9.4, §11.1-18)', () => {
    const render = loadPanel();
    const card = (html) => (/<h2>vLLM on this computer<\/h2>[\s\S]*?(?=<div class="card">)/.exec(html) || [''])[0];
    const win = card(render(vllmState({ adopted: true, takenOver: { root: '/home/ateliernum/lol-spike', platform: 'win32', undo: true } })));
    assert.ok(win.includes('The farm now runs vLLM, from /home/ateliernum/lol-spike: you change its model, people and context here, and it starts and stops with the farm. If this computer started vLLM at log on before, that now only opens the Farm app.'), win);
    assert.ok(win.includes('Undo puts it back as it was: the farm routes to this vLLM without running it, and vLLM keeps running. Possible until a setting changes or the farm restarts.') && /<button data-vundo>Undo<\/button>/.test(win));
    const lin = card(render(vllmState({ takenOver: { root: '/home/me/lol-vllm', platform: 'linux', undo: false } })));
    assert.ok(lin.includes('If a service started it at boot before (lol-vllm), that service starts nothing now: to remove it, run  sudo systemctl disable lol-vllm .'), lin);
    assert.ok(!lin.includes('data-vundo'), 'a setting changed, or vLLM restarted: no Undo');
    assert.ok(render(vllmState({ takenOver: { root: '/r', platform: 'win32', undo: true } }, { job: { label: 'x', done: false } })).includes('data-vundo disabled'), 'not while a job runs');
    const panelSrc = fs.readFileSync(path.join(__dirname, '..', 'src', 'admin', 'index.html'), 'utf8');
    const srvSrc = fs.readFileSync(path.join(__dirname, '..', 'src', 'selfServer.js'), 'utf8');
    for (const r of ['vllm/take-over', 'vllm/take-over/undo']) assert.ok(panelSrc.includes(`'/lol/admin/${r}'`) && srvSrc.includes(`'/lol/admin/${r}'`), r);
    // The admin state the farm gives: the offer, then what was done.
    const upSrc = fs.readFileSync(path.join(__dirname, '..', 'src', 'commands', 'up.js'), 'utf8');
    assert.ok(/takeOver: takeOverOffer \?/.test(upSrc) && /takenOver: takeOverDone \?/.test(upSrc));
});

// ---- model storage (owner, 2026-10-12: ONE folder for the farm's models; src/storage.js) -----------------------------
const ST = require('../src/storage');
const tmpDir = (tag) => fs.mkdtempSync(path.join(os.tmpdir(), `lol-storage-${tag}-`));
const writeFile = (p, data) => { fs.mkdirSync(path.dirname(p), { recursive: true }); fs.writeFileSync(p, data); };
const sha = (b) => require('crypto').createHash('sha256').update(b).digest('hex');

test('storage: the farm\'s folders with and without a folder chosen (every user of them follows)', () => {
    const ollamaMod = require('../src/ollama');
    const sttM = require('../src/stt');
    const lc = require('../src/llamacpp');
    const emb = require('../src/embed');
    const before = { ...ST.useStorage({}) };
    try {
        // None chosen: today's places, nothing changes for a farm that never sets it.
        ST.useStorage({ storage: { dir: null, ollama: null } });
        assert.equal(ollamaMod.modelsDir(), path.join(__dirname, '..', '.models'));
        assert.equal(sttM.modelsDir(), path.join(__dirname, '..', '.stt', 'models'));
        assert.equal(ST.ollamaModelsFor(), null, 'Ollama keeps its own place');
        assert.deepEqual(ST.ollamaEnv(), {}, 'and the farm sets no OLLAMA_MODELS');
        assert.equal(ConfigSchema.parse({}).storage.dir, null);
        // A folder chosen: every download goes into it, one subfolder per store.
        const dir = path.join(os.tmpdir(), 'LlmOnLan models');
        ST.useStorage({ storage: { dir, ollama: null } });
        assert.equal(ollamaMod.modelsDir(), path.join(dir, 'gguf'), 'llama.cpp\'s models, drafts, the build\'s archives');
        assert.equal(path.dirname(ollamaMod.ggufPathFor('https://h.co/r/resolve/main/x.gguf')), path.join(dir, 'gguf'));
        assert.equal(lc.fileFor('https://h.co/r/resolve/main/x.gguf'), path.join(dir, 'gguf', 'x.gguf'));
        assert.equal(lc.fileFor('F:\\models\\y.gguf'), 'F:\\models\\y.gguf', 'a file by path is used where it is');
        assert.ok(emb.argsFor({ proxy: {}, embed: { port: 1 } })[1].startsWith(path.join(dir, 'gguf')), 'document search\'s model');
        assert.equal(sttM.modelsDir(), path.join(dir, 'speech-to-text'));
        assert.deepEqual(ST.ollamaEnv(), { OLLAMA_MODELS: path.join(dir, 'ollama') }, 'an Ollama the farm starts');
        // An Ollama model folder used where it is wins over <dir>/ollama.
        assert.deepEqual(ST.ollamaEnv({ dir, ollama: 'E:\\ollama-models' }), { OLLAMA_MODELS: 'E:\\ollama-models', OLLAMA_NOPRUNE: '1' }, 'and Ollama never prunes in it (review M5)');
        // Linux: vLLM's root for a new install, only with a folder its scripts take.
        assert.equal(ST.vllmRootFor({ dir: '/data/llm' }), '/data/llm/vllm');
        assert.equal(ST.vllmRootFor({ dir: '/data/my models' }), null, 'a space: vLLM\'s scripts refuse it, so not there');
        const st = V.parseStatus('home=/home/me\narch=x86_64\nroot=/x\n');
        assert.equal(V.resolveRoot({ vllm: { root: null }, storage: { dir: '/data/llm' } }, st), '/data/llm/vllm', 'a new install goes into the folder');
        assert.equal(V.resolveRoot({ vllm: { root: null }, storage: { dir: null } }, st), '/home/me/lol-vllm');
        assert.equal(V.resolveRoot({ vllm: { root: '/opt/v' }, storage: { dir: '/data/llm' } }, st), '/opt/v', 'an install stays where it is');
        // loadConfig sets them for every command (lol up, lol install): the one place.
        const cfgDir = tmpDir('cfg');
        fs.writeFileSync(path.join(cfgDir, 'lol.config.json'), JSON.stringify({ storage: { dir } }));
        require('../src/config').loadConfig(path.join(cfgDir, 'lol.config.json'));
        assert.equal(ollamaMod.modelsDir(), path.join(dir, 'gguf'));
        fs.rmSync(cfgDir, { recursive: true, force: true });
        // The schema: absolute paths only.
        assert.equal(ConfigSchema.safeParse({ storage: { dir: 'models' } }).success, false, 'a relative folder');
        assert.equal(ConfigSchema.safeParse({ storage: { dir, bogus: 1 } }).success, false, 'strict');
    } finally { ST.useStorage({ storage: before }); }
});

test('storage: Move here copies, checks, then deletes — a cut mid-copy is finished, never trusted; nothing deleted that has no copy', async () => {
    const root = tmpDir('move');
    try {
        const from = path.join(root, 'old'); const to = path.join(root, 'new', 'gguf');
        const big = Buffer.alloc(3 * 1024 * 1024 + 17, 7);
        writeFile(path.join(from, 'model.gguf'), big);
        writeFile(path.join(from, 'sub', 'draft.gguf'), Buffer.from('draft'));
        writeFile(path.join(from, 'half.gguf.part'), Buffer.from('a download in progress'));   // never copied, never deleted
        const files = await ST.listFiles(from);
        assert.deepEqual(files.map((f) => f.rel).sort(), ['model.gguf', path.join('sub', 'draft.gguf')]);
        assert.equal(await ST.bytesToCopy(from, to, files), big.length + 5);
        // A cut in the middle of the big file (Stop, a crash): its part file is dropped, nothing is renamed into place.
        let seen = 0;
        await assert.rejects(ST.copyStore(from, to, files, { onBytes: (n) => { seen += n; }, isCancelled: () => seen > 0, since: 0 }), /Stopped/);
        assert.ok(!fs.existsSync(path.join(to, 'model.gguf')), 'no half file under its own name');
        // A power cut can leave a part file behind: it is copied again, never trusted.
        writeFile(path.join(to, 'model.gguf' + ST.PART), Buffer.from('garbage'));
        const since = Date.now() - 1000;
        const r = await ST.copyStore(from, to, files, { since });
        assert.equal(r.copied, 2);
        assert.ok(fs.readFileSync(path.join(to, 'model.gguf')).equals(big), 'the copy is the original');
        assert.ok(!fs.existsSync(path.join(to, 'model.gguf' + ST.PART)), 'the part file became the copy');
        const v = await ST.verifyStore(from, to, files);
        assert.deepEqual(v, { ok: true, problems: [] });
        // A copy that differs is never deleted from: its original stays.
        fs.writeFileSync(path.join(to, 'sub', 'draft.gguf'), 'DRAFT!!');
        const v2 = await ST.verifyStore(from, to, files);
        assert.equal(v2.ok, false);
        assert.match(v2.problems[0], /is 7 bytes, not 5/);
        const d = await ST.deleteMoved(from, to);
        assert.deepEqual([d.deleted, d.kept], [1, 1]);
        assert.ok(!fs.existsSync(path.join(from, 'model.gguf')) && fs.existsSync(path.join(from, 'sub', 'draft.gguf')), 'only the file with a good copy went');
        assert.ok(fs.existsSync(path.join(from, 'half.gguf.part')), 'an unfinished download stays');
        // Someone else's file under the same name (not one this move wrote): never overwritten, the move stops.
        const other = path.join(root, 'other'); writeFile(path.join(other, 'a.bin'), Buffer.from('mine'));
        const theirs = path.join(root, 'theirs'); writeFile(path.join(theirs, 'a.bin'), Buffer.from('theirs, longer'));
        fs.utimesSync(path.join(theirs, 'a.bin'), new Date(2020, 1, 1), new Date(2020, 1, 1));
        await assert.rejects(ST.copyStore(other, theirs, await ST.listFiles(other)), /already there and differs/);
        assert.equal(fs.readFileSync(path.join(theirs, 'a.bin'), 'utf8'), 'theirs, longer');
        // ...but a copy this move wrote, whose original changed meanwhile (a manifest re-written by a pull): replaced.
        await ST.copyStore(other, theirs, await ST.listFiles(other), { written: { 'a.bin': 'its sum when copied' } });
        assert.equal(fs.readFileSync(path.join(theirs, 'a.bin'), 'utf8'), 'mine');
    } finally { fs.rmSync(root, { recursive: true, force: true }); }
});

test('storage: a model in Hugging Face\'s shared blobs moves as its file, checked by its name; the shared file is never deleted (PRO 6000, 2026-10-13)', async () => {
    // huggingface_hub keeps a file ONCE in <hub>/blobs/<2>/<its own hash> (marked .huggingface-shared-blobs) and the
    // model's own blobs/<sha256> links to it: Classify's Laya on the PRO 6000 stopped the move ("a link to something
    // outside"); then the shared file's name, read as a sha256, judged it damaged — the sha256 is the LINK's name.
    const root = tmpDir('hfshared');
    try {
        const hub = path.join(root, 'hub');
        const crypto = require('crypto');
        const weights = Buffer.from('laya weights');
        const sha = crypto.createHash('sha256').update(weights).digest('hex');                  // the model's link is named by it
        const xh = crypto.createHash('sha256').update('another kind of hash').digest('hex');    // the shared file's name
        writeFile(path.join(hub, 'blobs', '.huggingface-shared-blobs'), Buffer.from('1\n'));
        writeFile(path.join(hub, 'blobs', xh.slice(0, 2), xh), weights);
        const repo = path.join(hub, 'models--x--laya');
        writeFile(path.join(repo, 'blobs', 'cfg'), Buffer.from('{}'));
        fs.mkdirSync(path.join(repo, 'snapshots', 's1'), { recursive: true });
        try {
            fs.symlinkSync(path.join('..', '..', 'blobs', xh.slice(0, 2), xh), path.join(repo, 'blobs', sha), 'file');
            fs.symlinkSync(path.join('..', '..', 'blobs', sha), path.join(repo, 'snapshots', 's1', 'model.safetensors'), 'file');
        } catch (e) { if (e.code === 'EPERM') { console.log('       (no symbolic links on this machine: skipped)'); return 'skip'; } throw e; }
        const to = path.join(root, 'F', 'classify', 'models--x--laya');
        const files = await ST.listFiles(repo);
        const w1 = files.find((f) => f.rel === path.join('blobs', sha));
        assert.equal(w1.size, weights.length, 'listed as the file it points to');
        assert.ok(files.find((f) => f.rel === path.join('snapshots', 's1', 'model.safetensors')).link, 'a link inside the model stays a link');
        const r = await ST.copyStore(repo, to, files);
        assert.deepEqual(r.damaged, [], 'not judged damaged by the shared file\'s own name');
        assert.ok(r.hashed.has(path.join('blobs', sha)), 'checked against the link\'s name, its sha256');
        assert.ok(!fs.lstatSync(path.join(to, 'blobs', sha)).isSymbolicLink() && fs.readFileSync(path.join(to, 'blobs', sha)).equals(weights), 'a real file in the farm\'s folder');
        assert.ok(fs.readFileSync(path.join(to, 'snapshots', 's1', 'model.safetensors')).equals(weights), 'the model loads from the new folder');
        assert.deepEqual(await ST.verifyStore(repo, to, files), { ok: true, problems: [] });
        const d = await ST.deleteMoved(repo, to);
        assert.equal(d.sharedLeftBytes, weights.length);
        assert.ok(fs.readFileSync(path.join(hub, 'blobs', xh.slice(0, 2), xh)).equals(weights), 'the shared file stays: another model may use it');
        assert.ok(!fs.existsSync(repo), 'the model\'s old folder is gone (only its links pointed there)');
        // A shared file whose content does not match the link's name IS damaged: not copied, its link left in place.
        const repo3 = path.join(hub, 'models--x--bad');
        const badName = 'ab' + xh.slice(2);
        writeFile(path.join(hub, 'blobs', 'ab', badName), Buffer.from('not what the name says'));
        fs.mkdirSync(path.join(repo3, 'blobs'), { recursive: true });
        fs.symlinkSync(path.join('..', '..', 'blobs', 'ab', badName), path.join(repo3, 'blobs', sha), 'file');
        const r3 = await ST.copyStore(repo3, path.join(root, 'F3'), await ST.listFiles(repo3));
        assert.deepEqual(r3.damaged, [path.join('blobs', sha)]);
        assert.ok(!fs.existsSync(path.join(root, 'F3', 'blobs', sha)), 'a damaged file is not copied');
        // Any other link out of the folder still stops the move.
        const other = path.join(root, 'other'); writeFile(path.join(other, 'blobs', 'x'), Buffer.from('elsewhere'));
        const repo2 = path.join(hub, 'models--y--z');
        fs.mkdirSync(path.join(repo2, 'blobs'), { recursive: true });
        fs.symlinkSync(path.join(other, 'blobs', 'x'), path.join(repo2, 'blobs', 'x'), 'file');
        await assert.rejects(ST.copyStore(repo2, path.join(root, 'F2'), await ST.listFiles(repo2)), /a link to something outside/);
    } finally { fs.rmSync(root, { recursive: true, force: true }); }
});

test('storage: a checksum the farm knows is checked (Ollama\'s blobs, document search\'s model); the same file twice is never deleted', async () => {
    const root = tmpDir('sum');
    try {
        const from = path.join(root, 'ollama'); const to = path.join(root, 'F', 'ollama');
        const blob = Buffer.from('weights of a model');
        writeFile(path.join(from, 'blobs', `sha256-${sha(blob)}`), blob);
        writeFile(path.join(from, 'blobs', `sha256-${'0'.repeat(64)}`), Buffer.from('damaged'));   // its name says another content
        writeFile(path.join(from, 'manifests', 'registry.ollama.ai', 'library', 'm', 'latest'), Buffer.from('{}'));
        assert.equal(ST.digestOf('ollama', path.join('blobs', `sha256-${sha(blob)}`)), sha(blob));
        assert.equal(ST.digestOf('ollama', path.join('manifests', 'x')), null);
        assert.equal(ST.digestOf('gguf', 'embeddinggemma-2-BF16.gguf', { 'embeddinggemma-2-BF16.gguf': 'abc' }), 'abc');
        const files = await ST.listFiles(from);
        const digestFor = (rel) => ST.digestOf('ollama', rel);
        // A file damaged already (its checksum differs): never copied, left where it is, listed — the rest moves.
        const r0 = await ST.copyStore(from, to, files, { digestFor });
        assert.deepEqual(r0.damaged, [path.join('blobs', `sha256-${'0'.repeat(64)}`)]);
        assert.ok(!fs.existsSync(path.join(to, 'blobs', `sha256-${'0'.repeat(64)}`)) && !fs.existsSync(path.join(to, 'blobs', `sha256-${'0'.repeat(64)}${ST.PART}`)), 'a damaged file never lands');
        const kept = await ST.deleteMoved(from, to);
        assert.ok(fs.existsSync(path.join(from, 'blobs', `sha256-${'0'.repeat(64)}`)) && kept.notCopied === 1, 'and is never deleted: it has no copy');
        // Put back as it was for the rest.
        for (const f of await ST.listFiles(to)) if (!fs.existsSync(path.join(from, f.rel))) { fs.mkdirSync(path.dirname(path.join(from, f.rel)), { recursive: true }); fs.copyFileSync(path.join(to, f.rel), path.join(from, f.rel)); }
        fs.rmSync(to, { recursive: true, force: true });
        fs.rmSync(path.join(from, 'blobs', `sha256-${'0'.repeat(64)}`));
        const files2 = await ST.listFiles(from);
        const r = await ST.copyStore(from, to, files2, { digestFor });
        assert.equal(r.hashed.size, 1, 'checked while copying');
        // A copy made by an earlier run (a move cut short) is read again and checked.
        fs.writeFileSync(path.join(to, 'blobs', `sha256-${sha(blob)}`), Buffer.from('weights of a modeL'));   // same size, other bytes
        const v = await ST.verifyStore(from, to, files2, { digestFor });
        assert.equal(v.ok, false);
        assert.match(v.problems[0], /does not match its checksum|differs from/, 'a small file is compared byte for byte, a big one by its sum');
        // The same folder under two names (a junction): never "copied" onto itself, never deleted.
        const link = path.join(root, 'alias');
        fs.symlinkSync(from, link, 'junction');
        assert.ok(ST.sameFile(path.join(from, 'manifests', 'registry.ollama.ai', 'library', 'm', 'latest'), path.join(link, 'manifests', 'registry.ollama.ai', 'library', 'm', 'latest')));
        const d = await ST.deleteMoved(from, link);
        assert.equal(d.deleted, 0, 'nothing deleted when the "copy" is the file itself');
        assert.ok(fs.existsSync(path.join(from, 'blobs', `sha256-${sha(blob)}`)));
        // The link itself, as storage.js removes one (`unlinkSync`): Node 24's `rmSync(…, { recursive })`, the Farm app's Node
        // (Electron 42 and 45), goes through a junction and empties its target; Node 26's does not (2026-11-25).
        fs.unlinkSync(link);
        assert.ok(fs.existsSync(path.join(from, 'blobs')), 'removing the junction left the folder');
    } finally { fs.rmSync(root, { recursive: true, force: true }); }
});

test('storage: vLLM\'s weights on Linux — <root>/hf becomes a link to the farm\'s folder, the old one set aside, all of it idempotent', () => {
    const root = tmpDir('hf');
    try {
        const vroot = path.join(root, 'lol-vllm'); const to = path.join(root, 'F', 'vllm', 'hf');
        writeFile(path.join(vroot, 'hf', 'Qwen', 'config.json'), '{}');
        writeFile(path.join(to, 'Qwen', 'config.json'), '{}');
        const r = ST.linkHf(vroot, to);
        assert.deepEqual([r.ok, r.oldDir], [true, path.join(vroot, 'hf.lolmove-old')]);
        assert.ok(fs.lstatSync(path.join(vroot, 'hf')).isSymbolicLink(), 'hf is a link now');
        assert.equal(fs.realpathSync(path.join(vroot, 'hf', 'Qwen')), fs.realpathSync(path.join(to, 'Qwen')), 'the same paths lead to the new folder');
        assert.ok(fs.existsSync(path.join(vroot, 'hf.lolmove-old', 'Qwen', 'config.json')), 'the old copy is set aside, not deleted');
        assert.deepEqual(ST.linkHf(vroot, to), { ok: true, error: null, oldDir: path.join(vroot, 'hf.lolmove-old') }, 'again: nothing changes');
        // A move cut between the rename and the link: the link is made, the old copy found. (The link alone goes, as
        // above: on the Farm app's Node a recursive rm would empty the folder it points to.)
        fs.unlinkSync(path.join(vroot, 'hf'));
        assert.ok(!fs.existsSync(path.join(vroot, 'hf')) && fs.existsSync(path.join(vroot, 'hf.lolmove-old')));
        assert.equal(ST.linkHf(vroot, to).oldDir, path.join(vroot, 'hf.lolmove-old'));
        assert.ok(fs.existsSync(path.join(vroot, 'hf', 'Qwen', 'config.json')));
        // A second move: the link points at the newer folder.
        const to2 = path.join(root, 'G', 'vllm', 'hf'); writeFile(path.join(to2, 'Qwen', 'config.json'), '{}');
        assert.equal(ST.linkHf(vroot, to2).ok, true);
        assert.equal(fs.realpathSync(path.join(vroot, 'hf')), fs.realpathSync(to2));
        // A real hf beside a set-aside one from before: refused, nothing touched.
        fs.unlinkSync(path.join(vroot, 'hf')); writeFile(path.join(vroot, 'hf', 'x'), 'x');
        const no = ST.linkHf(vroot, to);
        assert.equal(no.ok, false);
        assert.match(no.error, /hf\.lolmove-old is already there/);
        assert.ok(fs.existsSync(path.join(vroot, 'hf', 'x')));
    } finally { fs.rmSync(root, { recursive: true, force: true }); }
});

test('storage: the folders a person may not choose (the farm\'s own files, one store inside another, a network share)', () => {
    const farm = path.join(__dirname, '..');
    const win = process.platform === 'win32';
    const at = (p) => (win ? `F:\\${p}` : `/data/${p}`);
    assert.match(ST.checkDir('').error, /Type a folder/);
    assert.match(ST.checkDir('models').error, /whole folder/);
    if (win) assert.match(ST.checkDir('\\\\nas\\share\\models').error, /another computer of the network/);
    assert.match(ST.checkDir(path.join(farm, 'models')).error, /inside the farm's own files/);
    assert.match(ST.checkDir(farm).error, /inside the farm's own files/);
    const stores = [{ id: 'ollama', from: at('ollama-models'), to: path.join(at('ollama-models'), 'x', 'ollama') }];
    assert.match(ST.checkDir(path.join(at('ollama-models'), 'x'), { stores }).error, /Ollama's models are in .*cannot be inside that folder, nor hold it/);
    const holds = [{ id: 'gguf', from: path.join(at('LLM'), 'gguf', 'old'), to: path.join(at('LLM'), 'gguf') }];
    assert.match(ST.checkDir(at('LLM'), { stores: holds }).error, /cannot be inside that folder, nor hold it/);
    assert.deepEqual(ST.checkDir(at('LlmOnLan models'), { stores: [{ id: 'gguf', from: path.join(farm, '.models'), to: path.join(at('LlmOnLan models'), 'gguf') }] }), { ok: true, error: null });
    if (win) assert.ok(ST.inside('f:\\llm\\GGUF', 'F:\\LLM'), 'Windows: a name in either case is the same folder');
});

test('storage: a hard disk or a USB drive is said (Windows: Get-PhysicalDisk; Linux: /sys/block)', async () => {
    assert.equal(ST.parseWinDisk('HDD|SATA\r\n'), 'hdd');
    assert.equal(ST.parseWinDisk('SSD|NVMe'), 'ssd');
    assert.equal(ST.parseWinDisk('SSD|USB'), 'usb', 'the PRO 6000\'s drive E: (a USB SSD)');
    assert.equal(ST.parseWinDisk('Unspecified|RAID'), null);
    assert.equal(ST.linuxDiskKind({ sysPath: '/sys/devices/pci0000:00/0000:00:14.0/usb2/2-1/2-1:1.0/host6/target6:0:0/6:0:0:0/block/sdb/sdb1', rotational: '0\n' }), 'usb');
    assert.equal(ST.linuxDiskKind({ sysPath: '/sys/devices/pci0000:00/ata1/host0/target0:0:0/0:0:0:0/block/sda/sda1', rotational: '1\n' }), 'hdd');
    assert.equal(ST.linuxDiskKind({ sysPath: '/sys/devices/pci0000:00/nvme/nvme0/nvme0n1/nvme0n1p2', rotational: '0' }), 'ssd');
    assert.equal(ST.linuxDiskKind({ sysPath: '/sys/devices/virtual/block/dm-0', rotational: null }), null);
    const mi = '22 1 259:2 / / rw - ext4 /dev/nvme0n1p2 rw\n90 22 8:17 / /mnt/big rw - ext4 /dev/sdb1 rw\n91 22 8:1 / /mnt/big\\040disk rw - ext4 /dev/sda1 rw\n';
    assert.equal(ST.mountDevice(mi, '/mnt/big/llm'), '8:17');
    assert.equal(ST.mountDevice(mi, '/mnt/big disk/llm'), '8:1', 'a mount point with a space');
    assert.equal(ST.mountDevice(mi, '/mnt/bigger'), '259:2', 'not a prefix of a name');
    let asked = null;
    const kind = await ST.diskKind('Q:\\models', { platform: 'win32', run: async (cmd, args) => { asked = args.join(' '); return { ok: true, out: 'HDD|SATA' }; } });
    assert.equal(kind, 'hdd');
    assert.match(asked, /Get-Partition -DriveLetter Q/);
    assert.match(ST.slowDiskText('hdd'), /hard disk/);
    assert.match(ST.slowDiskText('usb'), /USB/);
    assert.equal(ST.slowDiskText('ssd'), null);
});

test('storage: "Use the models in this folder" finds .gguf files (split parts grouped), Hugging Face folders and an Ollama model folder', async () => {
    const root = tmpDir('scan');
    try {
        writeFile(path.join(root, 'a', 'Qwen-Q4.gguf'), Buffer.alloc(10));
        writeFile(path.join(root, 'a', 'mmproj-F16.gguf'), Buffer.alloc(3));
        writeFile(path.join(root, 'a', 'mtp-Qwen-Q4_0.gguf'), Buffer.alloc(3));             // a draft: not a model to chat with
        writeFile(path.join(root, 'b', 'Big-00001-of-00002.gguf'), Buffer.alloc(5));
        writeFile(path.join(root, 'b', 'Big-00002-of-00002.gguf'), Buffer.alloc(5));
        writeFile(path.join(root, 'b', 'Half-00001-of-00003.gguf'), Buffer.alloc(5));       // two parts missing
        writeFile(path.join(root, 'hf', 'Gemma', 'config.json'), '{"vision_config": {}}');
        writeFile(path.join(root, 'hf', 'Gemma', 'model.safetensors'), Buffer.alloc(20));
        writeFile(path.join(root, 'hf', 'Gemma', 'sub', 'x.gguf'), Buffer.alloc(1));         // inside a model folder: not looked at
        writeFile(path.join(root, 'notes', 'config.json'), '{}');                            // no weights: no model
        writeFile(path.join(root, 'ol', 'blobs', 'sha256-' + 'a'.repeat(64)), Buffer.alloc(7));
        writeFile(path.join(root, 'ol', 'manifests', 'registry.ollama.ai', 'library', 'gemma4', '12b'), '{}');
        writeFile(path.join(root, 'ol', 'manifests', 'hf.co', 'unsloth', 'Qwen-GGUF', 'UD-Q4'), '{}');
        const f = await ST.scanFolder(root);
        const g = Object.fromEntries(f.gguf.map((x) => [x.label, x]));
        assert.deepEqual(Object.keys(g).sort(), ['Big', 'Half', 'Qwen-Q4']);
        assert.equal(g['Qwen-Q4'].mmproj, path.join(root, 'a', 'mmproj-F16.gguf'), 'its projector, next to it');
        assert.deepEqual([g.Big.parts, g.Big.complete, g.Big.bytes, g.Big.path], [2, true, 10, path.join(root, 'b', 'Big-00001-of-00002.gguf')]);
        assert.deepEqual([g.Half.complete, g.Half.found], [false, 1]);
        assert.deepEqual(f.hf.map((x) => [x.label, x.vision, x.bytes]), [['Gemma', true, 20 + 21]]);
        assert.deepEqual(f.ollama.map((x) => [x.path, x.models, x.bytes]), [[path.join(root, 'ol'), ['gemma4:12b', 'hf.co/unsloth/Qwen-GGUF:UD-Q4'], 7]]);
        assert.equal(ST.wslPathOf('F:\\LLM models\\Gemma'), '/mnt/f/LLM models/Gemma', 'vLLM in WSL reads a Windows drive there');
        assert.equal(ST.wslPathOf('/home/x'), null);
    } finally { fs.rmSync(root, { recursive: true, force: true }); }
});

test('storage: Ollama\'s model folder — its manifests, its own log, and the check that tells which folder it reads', async () => {
    assert.deepEqual(ST.manifestRels('gemma4:12b'), [path.join('manifests', 'registry.ollama.ai', 'library', 'gemma4', '12b'), path.join('manifests-v2', 'ollama.com', 'library', 'gemma4', '12b')]);
    assert.deepEqual(ST.manifestRels('hf.co/unsloth/Qwen3.8-27B-GGUF:UD-IQ2_XXS')[0], path.join('manifests', 'hf.co', 'unsloth', 'Qwen3.8-27B-GGUF', 'UD-IQ2_XXS'));
    assert.deepEqual(ST.manifestRels('me/model')[0], path.join('manifests', 'registry.ollama.ai', 'me', 'model', 'latest'));
    assert.deepEqual(ST.manifestRels('../x'), [], 'no way out of the folder');
    // The "server config" line Ollama's app writes at each start (from the PRO 6000's server.log, 2026-10-12).
    const line = 'time=2026-10-07T13:43:00.000+02:00 level=INFO source=routes.go msg="server config" env="map[CUDA_VISIBLE_DEVICES: OLLAMA_MODELS:C:\\\\Users\\\\ateliernum\\\\.ollama\\\\models OLLAMA_MULTIUSER_CACHE:false OLLAMA_NEW_ENGINE:false]"';
    assert.equal(ST.ollamaStoreInLog(line), 'C:\\Users\\ateliernum\\.ollama\\models');
    assert.equal(ST.ollamaStoreInLog(line.replace('C:\\\\Users\\\\ateliernum\\\\.ollama\\\\models', 'D:\\\\LLM models\\\\ollama')), 'D:\\LLM models\\ollama', 'a folder with a space');
    assert.equal(ST.ollamaStoreInLog(`${line}\n${line.replace('C:\\\\Users', 'E:\\\\Users')}`), 'E:\\Users\\ateliernum\\.ollama\\models', 'the last start wins');
    assert.equal(ST.ollamaStoreInLog('nothing here'), null);
    assert.equal(ST.ollamaLogFile({ platform: 'win32', env: { LOCALAPPDATA: 'C:\\L' } }), path.join('C:\\L', 'Ollama', 'server.log'));
    assert.equal(ST.ollamaLogFile({ platform: 'linux' }), null);
    // The check: a copy of a manifest under a name nobody uses; Ollama lists it only when it reads that folder.
    const store = tmpDir('ollama');
    try {
        writeFile(path.join(store, 'blobs', 'sha256-' + 'b'.repeat(64)), Buffer.alloc(3));
        writeFile(path.join(store, 'manifests', 'registry.ollama.ai', 'library', 'gemma4', '12b'), '{"m":1}');
        writeFile(path.join(store, 'manifests', 'registry.ollama.ai', 'library', ST.CANARY, 'left0'), '{}');   // left by a farm stopped mid-check
        let listed = null;
        const reads = (base) => async () => { const dir = path.join(base, 'manifests', 'registry.ollama.ai', 'library', ST.CANARY); listed = fs.existsSync(dir) ? fs.readdirSync(dir) : []; return ['gemma4:12b', ...listed.map((t) => `${ST.CANARY}:${t}`)]; };
        assert.equal(await ST.ollamaReads('h', store, reads(store)), true, 'it reads this folder');
        assert.equal(listed.length, 1, 'one check at a time; the leftover went first');
        assert.ok(!fs.existsSync(path.join(store, 'manifests', 'registry.ollama.ai', 'library', ST.CANARY)), 'the check leaves nothing behind');
        assert.equal(await ST.ollamaReads('h', store, async () => ['gemma4:12b']), false, 'it reads another folder');
        assert.equal(await ST.ollamaReads('h', store, async () => null), null, 'no answer: cannot tell');
        assert.equal(ST.storeHasModel(store, 'gemma4:12b'), true);
        assert.equal(ST.storeHasModel(store, 'qwen3:8b'), false);
        assert.ok(ST.isOllamaStore(store));
    } finally { fs.rmSync(store, { recursive: true, force: true }); }
});

test('llama.cpp: a .gguf by path is used where it is — never downloaded, said when it is gone', async () => {
    const lc = require('../src/llamacpp');
    const dir = tmpDir('lcpath');
    try {
        const one = path.join(dir, 'My Model-00001-of-00002.gguf');
        writeFile(one, Buffer.alloc(4));
        const cfg = (model) => ({ llamacpp: { ...defaultConfig().llamacpp, model, mmproj: null } });
        assert.equal(lc.onDisk(one), false, 'a part is missing');
        const miss = await lc.ensureModel(cfg(one));
        assert.equal(miss.ok, false);
        assert.match(miss.message, /is not there any more \(or a part of it is missing\)/);
        writeFile(path.join(dir, 'My Model-00002-of-00002.gguf'), Buffer.alloc(6));
        const ok = await lc.ensureModel(cfg(path.join(dir, 'My Model-00002-of-00002.gguf')));
        assert.deepEqual([ok.ok, ok.modelPath, ok.cached], [true, one, true], 'any part given: the first part is loaded');
        assert.equal(lc.weightsBytesFor(one), 10);
        // The schema: an entry by path, or by link; one of the two.
        const lib = ConfigSchema.parse({ llamacpp: { model: one, library: [{ id: 'm', label: 'M', path: one }] } }).llamacpp;
        assert.deepEqual([lib.model, lib.library[0].url, lib.library[0].path], [one, null, one]);
        assert.equal(ConfigSchema.safeParse({ llamacpp: { library: [{ id: 'm', label: 'M' }] } }).success, false, 'neither a link nor a file');
        assert.equal(ConfigSchema.safeParse({ llamacpp: { model: 'models/x.gguf' } }).success, false, 'a relative path');
    } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});

test('vLLM: a model folder by path anywhere in its Linux (status.sh pathmodel=), never deleted by Remove', () => {
    const st = V.parseStatus('home=/home/me\narch=x86_64\nroot=/home/me/lol-vllm\nmodel=Qwen3.6-35B-A3B-NVFP4 23000000 vision=1 native=262144 partial=0\npathmodel=9100000 vision=1 native=131072 partial=0 /mnt/f/LLM models/gemma-4\n');
    assert.deepEqual(st.models.map((m) => [m.folder, m.path || null]), [['Qwen3.6-35B-A3B-NVFP4', null], [null, '/mnt/f/LLM models/gemma-4']]);
    const r = V.newLibraryEntry({ path: '/mnt/f/LLM models/gemma-4/', found: { bytes: 9.3e9, vision: true } }, defaultConfig().vllm.library);
    assert.equal(r.entry.path, '/mnt/f/LLM models/gemma-4');
    assert.deepEqual([r.entry.repo, r.entry.folder, r.entry.sizeGb, r.entry.vision], [null, null, 9.3, true]);
    assert.ok(r.entry.args.includes('gemma4'), 'its family\'s flags');
    assert.match(V.newLibraryEntry({ path: '/mnt/f/LLM models/gemma-4' }, [r.entry]).error, /already in the list/);
    assert.equal(V.newLibraryEntry({ path: '/home/me/../etc' }, []).error, 'That is not a model folder.');
    assert.equal(V.newLibraryEntry({ path: 'relative/x' }, []).error, 'That is not a model folder.');
    assert.equal(V.newLibraryEntry({ path: '/x/"quoted"' }, []).error, 'That is not a model folder.');
    const cfg = ConfigSchema.parse({ vllm: { model: r.entry.id, library: [...defaultConfig().vllm.library, r.entry] } });
    assert.equal(V.diskOf(st, r.entry).path, '/mnt/f/LLM models/gemma-4');
    assert.equal(V.diskOf(st, { ...r.entry, path: '/nowhere' }), undefined);
    assert.equal(V.modelDir(r.entry, '/home/me/lol-vllm'), '/mnt/f/LLM models/gemma-4', 'loaded where it is');
    assert.equal(V.modelDir(cfg.vllm.library[0], '/home/me/lol-vllm'), '/home/me/lol-vllm/hf/Qwen3.6-35B-A3B-NVFP4');
    assert.equal(V.settingsOf(cfg, '/home/me/lol-vllm').modelPath, '/mnt/f/LLM models/gemma-4', 'adoption compares the folder it runs from');
    const st2 = { ...st, gpu: { name: 'NVIDIA RTX PRO 6000 Blackwell Workstation Edition', totalGib: 95.6, freeGib: 90, cap: 12 } };
    const plan = V.planFor(cfg, st2);
    assert.equal(plan.ok, true, plan.reason);
    assert.equal(plan.env.LOL_VLLM_MODEL, '/mnt/f/LLM models/gemma-4');
    const gone = V.problemsFrom({ platform: 'linux', arch: 'x64', st: { ...st2, models: st2.models.filter((m) => !m.path), installs: [{ root: '/home/me/lol-vllm', version: '0.30.0' }], curl: '/usr/bin/curl', cc: '/usr/bin/gcc' } }, cfg);
    assert.ok(gone.problems.some((p) => /is not in \/mnt\/f\/LLM models\/gemma-4 any more/.test(p)), gone.problems.join(' | '));
    assert.equal(ConfigSchema.safeParse({ vllm: { library: [{ id: 'x', label: 'x', path: '/a/../b' }] } }).success, false);
});

test('WSL\'s Linux disk: where it is, and its move (terminate, then all of WSL only when it keeps the disk)', async () => {
    const reg = [
        'HKEY_CURRENT_USER\\Software\\Microsoft\\Windows\\CurrentVersion\\Lxss',
        '    DefaultDistribution    REG_SZ    {9197}',
        '',
        'HKEY_CURRENT_USER\\Software\\Microsoft\\Windows\\CurrentVersion\\Lxss\\{9197}',
        '    DistributionName    REG_SZ    Ubuntu',
        '    BasePath    REG_SZ    C:\\Users\\me\\AppData\\Local\\wsl\\{9197}',
        '    VhdFileName    REG_SZ    ext4.vhdx',
        '',
        'HKEY_CURRENT_USER\\Software\\Microsoft\\Windows\\CurrentVersion\\Lxss\\{3de4}',
        '    DistributionName    REG_SZ    docker-desktop',
        '    BasePath    REG_SZ    \\\\?\\D:\\docker\\wsl',
    ].join('\r\n');
    assert.deepEqual(V.lxssEntries(reg), [
        { name: 'Ubuntu', folder: 'C:\\Users\\me\\AppData\\Local\\wsl\\{9197}', vhd: 'ext4.vhdx' },
        { name: 'docker-desktop', folder: 'D:\\docker\\wsl', vhd: 'ext4.vhdx' },
    ]);
    // What wsl.exe answered (WSL 2.6.3, French Windows, measured 2026-10-12 on a scratch distribution).
    const fr = (code) => ({ code: 4294967295, out: `Impossible d’effectuer l’opération.\r\nCode d'erreur : Wsl/Service/MoveDistro/${code}\r\n`, err: '', timedOut: false, error: null });
    assert.equal(V.moveAnswer(fr('WSL_E_DISTRO_NOT_STOPPED')).kind, 'running');
    assert.equal(V.moveAnswer(fr('ERROR_SHARING_VIOLATION')).kind, 'in-use');
    assert.equal(V.moveAnswer({ code: 0, out: 'L’opération a réussi.', err: '' }).kind, 'ok');
    assert.equal(V.moveAnswer({ code: 1, out: '', err: 'something else', timedOut: false }).kind, 'error');
    // The move: terminate; WSL keeps the disk (as it does while another Linux runs, measured): without the person's yes to
    // stopping all of WSL, it waits 90 s for WSL to let go, then says so; nothing else is stopped.
    const disk = { distro: 'Ubuntu', folder: 'C:\\w', file: 'C:\\w\\ext4.vhdx', bytes: 10, drive: 'C' };
    // wsl.exe's other answers: its help lists --move (WSL 2.3+); `-l --running -q` the names that run (UTF-16).
    const other = (args, running = ['Ubuntu', 'Alpine']) => (args[0] === '--help' ? { code: 4294967295, out: '    --manage <Distro> <Options...>\n        --move <Location>', err: '' }
        : args.includes('--running') ? { code: 0, out: Buffer.from(running.join('\r\n') + '\r\n', 'utf16le'), err: '' } : { code: 0, out: '', err: '' });
    const calls0 = []; let waited = 0;
    const r0 = await V.moveWsl('Ubuntu', 'F:\\WSL\\Ubuntu', { disk, wait: async (ms) => { waited += ms; },
        run: async (cmd, args) => { calls0.push(args.join(' ')); return args.includes('--move') ? fr('ERROR_SHARING_VIOLATION') : other(args); } });
    assert.deepEqual([r0.ok, r0.inUse, r0.shutdown, calls0.includes('--shutdown'), waited], [false, true, false, false, 90000]);
    assert.match(r0.error, /keeps Ubuntu's disk in use while another Linux runs/);
    // With that yes (stopAll): `wsl --shutdown` once, then moved.
    const calls = []; const answers = [fr('ERROR_SHARING_VIOLATION'), fr('ERROR_SHARING_VIOLATION'), { code: 0, out: '', err: '' }];
    const run = async (cmd, args) => { calls.push(args.join(' ')); return args.includes('--move') ? answers.shift() : other(args); };
    const r = await V.moveWsl('Ubuntu', 'F:\\WSL\\Ubuntu', { run, wait: async () => {}, disk, stopAll: true, others: ['Alpine'] });
    assert.deepEqual([r.ok, r.shutdown], [true, true]);
    assert.deepEqual(calls, ['--help', '--terminate Ubuntu', '--manage Ubuntu --move F:\\WSL\\Ubuntu', '-l --running -q', '--shutdown', '--manage Ubuntu --move F:\\WSL\\Ubuntu', '--manage Ubuntu --move F:\\WSL\\Ubuntu']);
    // Moved at once (nothing else kept WSL up): no shutdown.
    const calls2 = [];
    const r2 = await V.moveWsl('Ubuntu', 'F:\\x', { run: async (c, a) => { calls2.push(a.join(' ')); return other(a); }, wait: async () => {}, disk });
    assert.deepEqual([r2.ok, r2.shutdown, calls2.includes('--shutdown')], [true, false, false]);
    // A folder that holds another distribution: said, nothing else tried.
    const r3 = await V.moveWsl('Ubuntu', 'F:\\x', { run: async (c, a) => (a.includes('--move') ? { code: 1, out: 'Wsl/Service/MoveDistro/ERROR_FILE_EXISTS', err: '' } : other(a)), wait: async () => {}, disk });
    assert.match(r3.error, /already holds another Linux disk/);
});

test('WSL (review m12): which Linux run, in any language; all of WSL stops only for the ones the person was asked about; a WSL without --move stops nothing', async () => {
    // `wsl -l --running -q` as wsl.exe 2.6.3 writes it (UTF-16 without a BOM, measured on this box), and with one.
    assert.deepEqual(V.parseWslNames(Buffer.from('Ubuntu\r\n', 'utf16le')), ['Ubuntu']);
    assert.deepEqual(V.parseWslNames(Buffer.concat([Buffer.from([0xff, 0xfe]), Buffer.from('Ubuntu\r\nAlpine\r\n', 'utf16le')])), ['Ubuntu', 'Alpine']);
    assert.deepEqual(await V.wslRunning({ run: async () => ({ code: 1, out: '', err: '' }) }), [], 'none runs');
    assert.equal(await V.wslRunning({ run: async () => ({ code: null, out: '', err: '', timedOut: true, error: 'timeout' }) }), null, 'no answer');
    const disk = { distro: 'Ubuntu', folder: 'C:\\w', file: 'C:\\w\\ext4.vhdx', bytes: 10, drive: 'C' };
    const help = { code: 4294967295, out: '  --manage <Distro> <Options...>\n      --move <Location>', err: '' };
    const busy = { code: 4294967295, out: 'Wsl/Service/MoveDistro/ERROR_SHARING_VIOLATION', err: '' };
    // Debian started after the question named only Alpine: no `wsl --shutdown`, the move ends and asks again.
    const calls = [];
    const r = await V.moveWsl('Ubuntu', 'F:\\WSL', { disk, stopAll: true, others: ['Alpine'], wait: async () => {},
        run: async (c, a) => { calls.push(a.join(' ')); return a[0] === '--help' ? help : a.includes('--running') ? { code: 0, out: Buffer.from('Ubuntu\r\nAlpine\r\nDebian\r\n', 'utf16le'), err: '' } : a.includes('--move') ? busy : { code: 0, out: '', err: '' }; } });
    assert.equal(r.ok, false);
    assert.match(r.error, /Debian started since you answered/);
    assert.ok(!calls.includes('--shutdown'), 'nothing it was not asked about is stopped');
    // A WSL that does not know --move: nothing stopped at all (not even the distribution).
    const calls2 = [];
    const r2 = await V.moveWsl('Ubuntu', 'F:\\WSL', { disk, wait: async () => {}, run: async (c, a) => { calls2.push(a.join(' ')); return { code: 0, out: 'Usage: wsl.exe [Argument]', err: '' }; } });
    assert.match(r2.error, /needs WSL 2\.3 or later/);
    assert.deepEqual(calls2, ['--help'], 'checked before --terminate');
    // up.js: the move carries the distribution the question named; a disk whose size cannot be read is refused.
    const upSrc = fs.readFileSync(path.join(__dirname, '..', 'src', 'commands', 'up.js'), 'utf8');
    assert.ok(/if \(body\.distro !== distro\)/.test(upSrc) && /cannot read the size of/.test(upSrc) && /await vllmMod\.wslRunning\(\)/.test(upSrc));
    assert.ok(!/running\|en cours/.test(upSrc), 'no localized words read any more');
});

test('panel: the Model storage card — where each store is, Move here, an unfinished move, Ollama\'s step; each engine card lists what a look found', () => {
    const render = loadPanel();
    const storage = {
        platform: 'win32', dir: null, ollamaFolder: null, ollamaBy: 'other', kind: null, slow: null, freeBytes: null, moving: false,
        stores: [
            { id: 'gguf', label: 'Model files for llama.cpp, document search and drafts', dir: 'C:\\farm\\.models', bytes: 23.4e9 },
            { id: 'stt', label: 'Speech to text\'s models', dir: 'C:\\farm\\.stt\\models', bytes: 1.6e9 },
            { id: 'ollama', label: 'Ollama\'s models', dir: 'C:\\Users\\me\\.ollama\\models', by: 'other', bytes: 127e9, models: 9 },
        ],
        move: null,
    };
    const card = (html) => (/<div class="card" id="storage-card">[\s\S]*?(?=<div class="card">)/.exec(html) || [''])[0];
    const c1 = card(render(adminState({ storage })));
    assert.ok(c1.includes('<h2>Model storage</h2>'));
    assert.ok(c1.includes('C:\\farm\\.models · 23 GB') && c1.includes('C:\\Users\\me\\.ollama\\models · 127 GB · run by the Ollama app or a service'), c1);
    assert.ok(/data-stmove>Move here<\/button>/.test(c1) && /data-stscan>Look<\/button>/.test(c1));
    assert.ok(c1.includes('vLLM\'s models live in WSL\'s Linux disk, which moves from the vLLM section.'));
    assert.ok(!c1.includes('data-stbrowse'), 'no Browse outside the Farm app');
    // A move cut short, then one switched that waits for the Ollama app.
    const cut = card(render(adminState({ storage: { ...storage, move: { to: 'F:\\LLM', switched: false, left: [{ id: 'gguf', label: 'Model files', from: 'C:\\farm\\.models', to: 'F:\\LLM\\gguf' }] } } })));
    assert.ok(cut.includes('A move to F:\\LLM did not finish') && cut.includes('data-stforget'), cut);
    const wait = card(render(adminState({ storage: { ...storage, dir: 'F:\\LLM', kind: 'hdd', slow: 'This folder is on a hard disk: slow.', move: { to: 'F:\\LLM', switched: true, ollamaStep: true, left: [{ id: 'ollama', label: 'Ollama\'s models', from: 'C:\\Users\\me\\.ollama\\models', to: 'F:\\LLM\\ollama', by: 'other' }] } } })));
    assert.ok(wait.includes('set Model location to F:\\LLM\\ollama') && wait.includes('data-stfinish') && wait.includes('⚠ This folder is on a hard disk'), wait);
    // What a look found: on the llama.cpp card, the vLLM card and the Ollama card (render's own scan state, set by Look).
    const fns = loadPanel();
    assert.ok(fs.readFileSync(path.join(__dirname, '..', 'src', 'admin', 'index.html'), 'utf8').includes("scanResult = r; scanPicked.clear();"));
    const panelSrc = fs.readFileSync(path.join(__dirname, '..', 'src', 'admin', 'index.html'), 'utf8');
    assert.ok(/function llamacppSection[\s\S]*?scanRows\('gguf'/.test(panelSrc) && /function vllmSection[\s\S]*?scanRows\('vllm'/.test(panelSrc) && /function vllmSection[\s\S]*?wslDiskRow\(/.test(panelSrc), 'each engine\'s part in its own section');
    void fns;
    // The vLLM card on Windows: WSL's Linux disk and its Move.
    const v = render(vllmState({ wslDisk: { distro: 'Ubuntu', folder: 'C:\\Users\\me\\AppData\\Local\\wsl\\{9197}', gb: 421, drive: 'C' } }));
    assert.ok(v.includes('Ubuntu, 421 GB, in C:\\Users\\me\\AppData\\Local\\wsl\\{9197}') && /data-wslmove>Move…<\/button>/.test(v), 'the WSL row');
    // One folder for everything (owner, 2026-10-12): with the farm's folder chosen, the disk's place offered is in it.
    const vd = render(vllmState({ wslDisk: { distro: 'Ubuntu', folder: 'C:\\w', gb: 421, drive: 'C' }, storageDir: 'F:\\LLM' }));
    assert.ok(vd.includes('value="F:\\LLM\\wsl\\Ubuntu"'), 'the WSL disk goes to <folder>\\wsl\\<distro> by default');
    assert.ok(/post\('\/lol\/admin\/vllm\/wsl-move', \{ folder: dest, stopAll: !!d\.stopAll, distro: d\.distro, others: d\.others \|\| \[\] \}/.test(panelSrc), 'the move carries what the question named (review m12)');
    // The folder gone missing (review M4): said on the card.
    const gone = card(render(adminState({ storage: { ...storage, dir: 'F:\\LLM', missing: 'The model folder F:\\LLM is missing (is its drive plugged in?).' } })));
    assert.ok(gone.includes('⚠ The model folder F:\\LLM is missing (is its drive plugged in?).'), gone);
    // A folder by path in the vLLM list: Remove never offers its files.
    const lib = vllmPanel().library.concat([{ id: 'g', label: 'Gemma here', path: '/mnt/f/m/g', downloaded: true, gbOnDisk: 9, active: false }]);
    assert.ok(/data-vrm="g" data-label="Gemma here" data-files="0"/.test(render(vllmState({ library: lib }))));
    // The routes exist on both sides.
    const srvSrc = fs.readFileSync(path.join(__dirname, '..', 'src', 'selfServer.js'), 'utf8');
    for (const r of ['storage/move', 'storage/finish', 'storage/forget', 'storage/scan', 'storage/use', 'storage/check', 'vllm/wsl-move']) {
        assert.ok(panelSrc.includes(`'/lol/admin/${r}'`) && srvSrc.includes(`'/lol/admin/${r}'`), r);
    }
});

test('panel: what a look in a folder found, on each engine\'s own card; a .gguf by path serving; the card while a move runs', () => {
    const render = loadPanel();
    const p = 'F:/models/SmolLM2-135M.gguf';
    const lc = { enabled: true, running: true, alias: 'assistant', model: p, contextLength: 'auto', contextResolved: 8192, parallel: 1,
        library: [{ id: 'smol', label: 'SmolLM2-135M', url: null, path: p, sizeGb: 0.1, note: 'On this computer: F:/models', downloaded: true }] };
    render.setScan({ dir: 'F:/models', found: {
        gguf: [{ path: p, label: 'SmolLM2-135M', gb: 0.1, parts: 1, complete: true }, { path: 'F:/models/Big-00001-of-00002.gguf', label: 'Big', gb: 30, parts: 2, complete: false }],
        vllm: [{ path: '/mnt/f/models/Gemma', shown: 'F:/models/Gemma', label: 'Gemma', gb: 9.3, vision: true, slow: true, usable: true }],
        ollama: [{ path: 'F:/models/ollama', models: ['gemma4:12b'], gb: 8 }] } });
    const html = render(adminState({ backend: { engine: 'llama.cpp', alias: 'assistant', model: 'SmolLM2-135M', contextLength: 8192, contextPerSlot: 8192, slots: 1 }, llamacpp: lc,
        storage: { platform: 'win32', stores: [], dir: null, ollamaFolder: 'f:/MODELS/ollama', move: null, moving: false } }));
    const lcCard = engSection(html, 'llamacpp');
    assert.ok(/SmolLM2-135M<\/div>[\s\S]*?<span class="badge on">serving<\/span>/.test(lcCard), 'the file used where it is is the one serving');
    assert.ok(lcCard.includes('Found in F:/models') && lcCard.includes('data-stpick="gguf:F:/models/SmolLM2-135M.gguf" disabled') && lcCard.includes('already in the list'), 'already in the list: read from the farm\'s state');
    assert.ok(/Big<\/label>[\s\S]*?a part of it is missing/.test(lcCard) && lcCard.includes('data-stuse="gguf"'));
    assert.ok(!lcCard.includes('/mnt/f/models/Gemma'), 'the vLLM folder is not on the llama.cpp card');
    assert.ok(engSection(html, 'ollama').includes('Ollama model folder: F:/models/ollama') && engSection(html, 'ollama').includes('<span class="badge on">chosen</span>'), 'the Ollama section: chosen, read from the farm (either case)');
    const v = render(vllmState({}, { storage: { platform: 'win32', stores: [], move: null } }));
    assert.ok(engSection(v, 'vllm').includes('F:/models/Gemma') && engSection(v, 'vllm').includes('on a Windows drive: it loads slower through WSL') && engSection(v, 'vllm').includes('data-stuse="vllm"'), 'the vLLM section lists its part');
    // While the move runs, the card points at the bar and says nothing about an unfinished move.
    const moving = render(adminState({ storage: { platform: 'win32', stores: [], moving: true, move: { to: 'F:/LLM', switched: false, left: [{ id: 'ollama', label: 'x', from: 'a', to: 'b', by: 'other' }] } } }));
    assert.ok(moving.includes('Moving: the bar at the top of the page says how far.') && !moving.includes('did not finish') && !moving.includes('set Model location'), 'no stale words during the move');
});

test('the Farm app starts its Ollama where the farm keeps the models (same rule as storage.js)', () => {
    const src = fs.readFileSync(path.join(__dirname, '..', '..', 'farm-app', 'src', 'main', 'installer.ts'), 'utf8');
    assert.ok(src.includes("if (s.ollama) return { OLLAMA_MODELS: s.ollama, OLLAMA_NOPRUNE: '1' };") && src.includes("return s.dir ? { OLLAMA_MODELS: path.join(s.dir, 'ollama') } : {};"), 'installer.ts ollamaModelsEnv');
    assert.ok(src.includes("path.join(s.dir, '.lol-storage')") && ST.MARKER === '.lol-storage', 'the same marker');
    assert.ok(/env: \{ \.\.\.childEnv\(\), \.\.\.ollamaModelsEnv\(\), OLLAMA_HOST/.test(src));
    assert.equal(ST.SUB.ollama, 'ollama');
    assert.deepEqual(ST.ollamaEnv({ dir: 'X:\\m', ollama: null }), { OLLAMA_MODELS: path.join('X:\\m', 'ollama') });
    const up = fs.readFileSync(path.join(__dirname, '..', 'src', 'commands', 'up.js'), 'utf8');
    assert.ok(up.includes('...storageMod.ollamaEnv(config.storage),'), 'lol up\'s own Ollama');
    const inst = fs.readFileSync(path.join(__dirname, '..', 'src', 'commands', 'install.js'), 'utf8');
    assert.ok(inst.includes("require('../storage').ollamaEnv(config.storage)"), 'lol install\'s');
});

// ---- model storage: the move itself (up.js makeStorage) — scratch folders, a fake Ollama, stubbed engines ----------------
// The review of 2026-10-12 (two independent ones) drove these: each test is one of its findings, and failed on d8ddb62.
// The fake Ollama reads one folder (its /api/tags lists that folder's manifests, as Ollama does at each call); the Ollama
// app starting on a folder prunes the blobs no manifest names (Ollama's own startup prune). llama.cpp, vLLM, the services
// and the Ollama app's settings are stubs that record what they were asked. The real jobs, journal and config file. No
// port, no real Ollama, no real WSL.
const { makeStorage, makeJobs } = require('../src/commands/up');
const quietLog = { ok() {}, err() {}, warn() {}, info() {}, step() {} };
const OL_HOST = 'http://127.0.0.1:11434';
// A model in an Ollama folder: its blobs (named by their sha256) and its manifest naming them. → the blobs' rels.
function putOllamaModel(store, name, parts, { damage = null } = {}) {
    const layers = parts.map((p) => {
        const b = Buffer.from(p);
        writeFile(path.join(store, 'blobs', `sha256-${sha(b)}`), damage === p ? Buffer.from(p.toUpperCase()) : b);
        return { mediaType: 'application/vnd.ollama.image.model', digest: `sha256:${sha(b)}`, size: b.length };
    });
    const [n, tag] = name.split(':');
    writeFile(path.join(store, 'manifests', 'registry.ollama.ai', 'library', n, tag), JSON.stringify({ schemaVersion: 2, config: layers[0], layers: layers.slice(1) }));
    return layers.map((l) => path.join('blobs', l.digest.replace(':', '-')));
}
const manifestFiles = (store) => {
    const out = []; const base = path.join(store, 'manifests', 'registry.ollama.ai', 'library');
    for (const n of (fs.existsSync(base) ? fs.readdirSync(base) : [])) for (const t of fs.readdirSync(path.join(base, n))) out.push({ name: `${n}:${t}`, file: path.join(base, n, t) });
    return out;
};
const ollamaNames = (store) => manifestFiles(store).map((m) => m.name).sort();
const digestsOf = (file) => { try { const j = JSON.parse(fs.readFileSync(file, 'utf8')); return [j.config, ...(j.layers || [])].filter(Boolean).map((l) => l.digest.replace(':', '-')); } catch { return []; } };
function ollamaPrune(store) {
    const named = new Set(manifestFiles(store).flatMap((m) => digestsOf(m.file)));
    const dir = path.join(store, 'blobs');
    for (const f of (fs.existsSync(dir) ? fs.readdirSync(dir) : [])) if (/^sha256-[0-9a-f]{64}$/.test(f) && !named.has(f)) fs.rmSync(path.join(dir, f));
}
// The models of a folder that miss a blob (broken: Ollama cannot load them).
const brokenIn = (store) => manifestFiles(store).filter((m) => digestsOf(m.file).some((d) => !fs.existsSync(path.join(store, 'blobs', d)))).map((m) => m.name);
function storageRig(root, { by = 'farm', storage = {}, olStore = null, extraTags = [], llamacpp = null, vllm = null, marker = true, app = null } = {}) {
    const configPath = path.join(root, 'cfg', 'lol.config.json');
    if (!fs.existsSync(configPath)) writeFile(configPath, JSON.stringify({ storage: { ...storage } }, null, 2));
    if (marker && storage.dir) writeFile(path.join(storage.dir, '.lol-storage'), '{}');
    const config = defaultConfig();
    const raw = JSON.parse(fs.readFileSync(configPath, 'utf8'));
    config.storage = { dir: (raw.storage || {}).dir || null, ollama: (raw.storage || {}).ollama || null };
    if (llamacpp) Object.assign(config.llamacpp, llamacpp);
    if (vllm) Object.assign(config.vllm, vllm);
    ST.useStorage(config);
    const defaultStore = path.join(root, 'home', '.ollama', 'models');
    const rig = {
        config, configPath, defaultStore, logStore: null,
        ol: { up: true, store: olStore || defaultStore, answers: true, starts: 0, kills: 0, extraTags },
        lc: { child: null, path: null, starts: [] }, vllmState: { phase: vllm && vllm.enabled ? 'ready' : null }, vllmCalls: [],
        appCalls: [], vllmHf: null, installing: false,
    };
    const ol = rig.ol;
    const ollama = {
        ...require('../src/ollama'),
        request: async (m, h, p) => {
            if (!ol.up || !ol.answers) throw new Error('ECONNREFUSED');
            if (p === '/api/tags') return { status: 200, json: { models: [...ollamaNames(ol.store), ...ol.extraTags].map((name) => ({ name })) } };
            return { status: 404, json: null };
        },
        version: async () => (ol.up ? '0.40.3' : null),
        warmModel: async () => {},
    };
    const jobs = makeJobs({ logger: quietLog });
    rig.ctx = {
        config, configPath, jobs, log: quietLog, ollama, sleep: async () => {},
        oll: { reachable: by ? [OL_HOST] : [], spawnedHosts: by === 'farm' ? [OL_HOST] : [], spawnedPids: by === 'farm' ? [4242] : [] },
        spawnOllama: () => { ol.store = ST.ollamaModelsFor(config.storage) || defaultStore; ol.up = true; ol.starts++; return 4243; },
        killTree: async () => { ol.up = false; ol.kills++; },
        isOllamaPid: async () => rig.pidIsOllama !== false,
        ollamaDefaultStore: () => defaultStore, ollamaStoreFromLog: async () => rig.logStore,
        // The Ollama app's settings: absent unless a test gives one (`app`: {ok, before}); it records what it was asked.
        ollamaApp: app ? {
            detect: async () => ({ ...app }),
            setModels: async (value) => { rig.appCalls.push(value); if (app.fail) return { ok: false, error: 'The Ollama app did not quit.' }; rig.appStartsOn(value); app.before = value; return { ok: true }; },
        } : { detect: async () => ({ ok: false, why: 'no app in this test' }), setModels: async () => ({ ok: false }) },
        vllmHf: () => rig.vllmHf, vllmInstalling: () => rig.installing,
        svcById: { embed: { pid: null }, stt: { pid: null } }, bringUp: async () => true, bringDown: async () => {},
        setEngineUp() {}, writeRuntimeState() {}, readOcrInstalled: async () => {}, ollamaCtxNum: () => 8192, kick() {},
        llamacppChild: () => rig.lc.child, lastModelPath: () => rig.lc.path,
        stopLlamacpp: async () => { rig.lc.child = null; },
        startLlamacpp: async () => {
            const f = require('../src/llamacpp').fileFor(config.llamacpp.model);
            rig.lc.starts.push(f);
            if (!fs.existsSync(f)) return { ok: false, message: `${f} is not there` };
            rig.lc.child = {}; rig.lc.path = f;
            return { ok: true };
        },
        onLlamacppStartFailed: async () => { rig.lc.failed = true; },
        vllmState: rig.vllmState, vllmSup: { ok: false }, vllmTarget: () => null,
        stopEngine: async (e) => { rig.vllmCalls.push(`stop ${e}`); rig.vllmState.phase = 'stopped'; return { ok: true }; },
        startVllm: async () => { rig.vllmCalls.push('start'); rig.vllmState.phase = 'ready'; return { ok: true }; },
        fallbackToOllama: async () => {},
        addLibraryPath: (p) => { config.llamacpp.library = [...(config.llamacpp.library || []), { id: path.basename(p), label: path.basename(p), url: null, path: p, mmproj: null, sizeGb: 0, mtp: false, note: '' }]; return { ok: true, model: { label: path.basename(p) } }; },
        persist: (section, patch) => { require('../src/configFile').patchSection(configPath, section, patch); return null; },
        wslMoving: () => false, wslDistro: () => null,
    };
    rig.ops = makeStorage(rig.ctx);
    rig.jobs = jobs;
    // The Ollama app starting on a folder (its Model location changed): it prunes the blobs no manifest names.
    rig.appStartsOn = (store) => { ol.store = store; ol.up = true; ol.starts++; ollamaPrune(store); rig.logStore = store; };
    rig.file = () => JSON.parse(fs.readFileSync(configPath, 'utf8'));
    rig.journal = () => ST.readJournal(configPath);
    // Move here, as the panel's button runs it (the plan, then the copy and the switch), with a look at each step.
    rig.move = async (dir, { onProgress = () => {}, cancelled = () => false, moveLent = false } = {}) => {
        const plan = await rig.ops.planMove(dir, { moveLent });
        if (plan.error) return { ok: false, error: plan.error };
        return rig.ops.moveRun(dir, plan, (what, pct, detail) => onProgress(what, detail), { cancelled });
    };
    rig.waitDl = async () => { for (let i = 0; i < 4000; i++) { const v = jobs.downloadView(); if (!v || v.done) return v; await new Promise((r) => setTimeout(r, 5)); } throw new Error('the download slot never finished'); };
    return rig;
}
// Each storage test leaves storage.js's folders as it found them, and never reaches a real one: the farm's own default
// folders and the machine's shared Hugging Face cache (Laya's repo there is a store) point into its scratch folder.
const withStorageRoot = (tag, fn) => async () => {
    const before = { ...ST.useStorage({}) };
    const defaults = { ...ST.DEFAULT }; const hub = process.env.HF_HUB_CACHE;
    const root = tmpDir(tag);
    Object.assign(ST.DEFAULT, { gguf: path.join(root, 'farm', '.models'), stt: path.join(root, 'farm', '.stt', 'models'), kokoro: path.join(root, 'farm', '.kokoro', 'models') });
    process.env.HF_HUB_CACHE = path.join(root, 'hf-hub');
    try { await fn(root); } finally {
        Object.assign(ST.DEFAULT, defaults);
        if (hub === undefined) delete process.env.HF_HUB_CACHE; else process.env.HF_HUB_CACHE = hub;
        ST.useStorage({ storage: before });
        // Not rmSync: Electron's leaves a folder that holds a Windows folder link, and deletes what the link points to.
        try { await fs.promises.rm(root, { recursive: true, force: true }); } catch (e) { console.error(`       (scratch folder not removed: ${e.message})`); }
    }
};

test('storage move (review 1): the Ollama app pointed at the new folder in the middle of the copy — no model left broken in either folder', withStorageRoot('rv1', async (root) => {
    const rig = storageRig(root, { by: 'other' });
    const A = rig.defaultStore; rig.logStore = A;
    const [b1] = putOllamaModel(A, 'alpha:1', ['alpha-config', 'alpha-weights']);
    putOllamaModel(A, 'beta:1', ['beta-config', 'beta-weights']);
    const D = path.join(root, 'D'); const to = path.join(D, 'ollama');
    let early = false;
    // A person sets the app's Model location while the blobs are still being copied (before any manifest is there).
    const r = await rig.move(D, { onProgress: () => { if (!early && fs.existsSync(path.join(to, b1))) { early = true; rig.appStartsOn(to); } } });
    assert.ok(early, 'the app started on the new folder in the middle of the copy (and pruned what it did not know yet)');
    assert.equal(r.ok, true, r.error);
    if (rig.journal()) { rig.ops.storageFinish(); await rig.waitDl(); }
    assert.deepEqual(brokenIn(A), [], `the old folder has no broken model: ${brokenIn(A)}`);
    assert.deepEqual(brokenIn(to), [], `the new folder has no broken model: ${brokenIn(to)}`);
    assert.deepEqual(ollamaNames(to), ['alpha:1', 'beta:1'], 'both models whole in the new folder');
}));

test('storage move (review 1): an Ollama model with a damaged blob keeps its manifest and its blobs in the old folder', withStorageRoot('rv1b', async (root) => {
    const rig = storageRig(root, { by: 'farm' });
    const A = rig.defaultStore;
    const gamma = putOllamaModel(A, 'gamma:1', ['gamma-config', 'gamma-weights'], { damage: 'gamma-weights' });
    putOllamaModel(A, 'delta:1', ['delta-config', 'delta-weights']);
    const D = path.join(root, 'D');
    const r = await rig.move(D);
    assert.equal(r.ok, true, r.error);
    assert.ok(ollamaNames(A).includes('gamma:1'), 'its manifest stays in the old folder');
    assert.ok(gamma.every((b) => fs.existsSync(path.join(A, b))), 'and every blob it names');
    assert.ok(!ollamaNames(A).includes('delta:1'), 'a whole model moved');
    assert.match(r.message, /damaged already/);
}));

test('storage (review 1, M2): an old Ollama manifest goes only when its copy has the same bytes and every blob it names is there and checked', async () => {
    const root = tmpDir('keep');
    try {
        const from = path.join(root, 'A'); const to = path.join(root, 'D');
        const a = putOllamaModel(from, 'alpha:1', ['alpha-config', 'alpha-weights']);
        putOllamaModel(to, 'alpha:1', ['alpha-config', 'alpha-weights']);
        const b = putOllamaModel(from, 'beta:1', ['beta-config', 'beta-weights']);
        putOllamaModel(to, 'beta:1', ['beta-config', 'beta-weights']);
        // beta's manifest in the new folder was re-written meanwhile: the same length, other bytes (a fixed-length manifest).
        const bm = path.join(to, 'manifests', 'registry.ollama.ai', 'library', 'beta', '1');
        const t0 = fs.readFileSync(bm, 'utf8'); fs.writeFileSync(bm, t0.replace('"schemaVersion":2', '"schemaVersion":3'));
        const files = await ST.listFiles(from, { only: ST.OLLAMA_PARTS });
        const verified = new Set([...a, ...b]);
        const keep = await ST.ollamaKeep(from, to, files, verified);
        assert.ok(!keep.has(path.join('manifests', 'registry.ollama.ai', 'library', 'alpha', '1')), 'alpha: same bytes, its blobs there: goes');
        assert.ok(keep.has(path.join('manifests', 'registry.ollama.ai', 'library', 'beta', '1')) && b.every((x) => keep.has(x)), 'beta: its manifest and its blobs stay');
        // A blob not checked in the new folder: its manifest stays.
        const k2 = await ST.ollamaKeep(from, to, files, new Set(a.slice(1)));
        assert.ok(k2.has(path.join('manifests', 'registry.ollama.ai', 'library', 'alpha', '1')));
        // The switch catches a same-size manifest that differs (byte for byte), never only by its size.
        const v = await ST.verifyStore(from, to, files.filter((f) => /beta/.test(f.rel)));
        assert.equal(v.ok, false);
        assert.match(v.problems[0], /differs from/);
    } finally { fs.rmSync(root, { recursive: true, force: true }); }
});

test('storage move (review 2, m10): a file already in the new folder that this move did not write is compared, never trusted, never written over', withStorageRoot('rv2', async (root) => {
    const A = path.join(root, 'A'); const D = path.join(root, 'D');
    const rig = storageRig(root, { storage: { dir: A } });
    writeFile(path.join(A, 'gguf', 'mine.gguf'), 'the farm model');
    writeFile(path.join(D, 'gguf', 'mine.gguf'), 'someone elses!');   // the same size, other bytes
    fs.utimesSync(path.join(D, 'gguf', 'mine.gguf'), new Date(2020, 1, 1), new Date(2020, 1, 1));
    const r = await rig.move(D);
    assert.equal(r.ok, false);
    assert.match(r.error, /already there and differs/);
    assert.equal(fs.readFileSync(path.join(A, 'gguf', 'mine.gguf'), 'utf8'), 'the farm model', 'the original stays');
    assert.equal(fs.readFileSync(path.join(D, 'gguf', 'mine.gguf'), 'utf8'), 'someone elses!', 'theirs is not written over');
    // Another size, written AFTER the move began (its date says nothing): still not this move's, still refused.
    fs.writeFileSync(path.join(D, 'gguf', 'mine.gguf'), 'someone else, longer');
    const r2 = await rig.move(D);
    assert.equal(r2.ok, false);
    assert.equal(fs.readFileSync(path.join(D, 'gguf', 'mine.gguf'), 'utf8'), 'someone else, longer');
    // The same bytes there already: they count as the copy, and the move ends.
    fs.writeFileSync(path.join(D, 'gguf', 'mine.gguf'), 'the farm model');
    const r3 = await rig.move(D);
    assert.equal(r3.ok, true, r3.error);
    assert.ok(!fs.existsSync(path.join(A, 'gguf', 'mine.gguf')));
}));

test('storage move (review 3, M1): Move here to the folder already in use copies what is elsewhere first; an empty setting is never the working folder', withStorageRoot('rv3', async (root) => {
    const D = path.join(root, 'D');
    const rig = storageRig(root, { by: 'other', storage: { dir: D } });
    const A = rig.defaultStore; rig.logStore = A;
    putOllamaModel(A, 'alpha:1', ['alpha-config', 'alpha-weights']);
    const r = await rig.move(D);
    assert.equal(r.ok, true, r.error);
    assert.deepEqual(ollamaNames(path.join(D, 'ollama')), ['alpha:1'], 'the app\'s models are copied before anyone points the app there');
    assert.deepEqual(brokenIn(path.join(D, 'ollama')), []);
    const st = rig.ops.storageAdminState();
    assert.equal(st.move.switched, true, 'switched: the journal says so');
    assert.deepEqual(st.move.left.map((x) => [x.id, x.by]), [['ollama', 'other']]);
    // A farm run from the folder it picks (its working folder), with no folder set: copied, never taken as switched
    // (an empty setting resolved to the working folder).
    const root2 = path.join(root, 'second'); const D2 = path.join(root2, 'D');
    const rig2 = storageRig(root2, { by: 'farm' });
    putOllamaModel(rig2.defaultStore, 'beta:1', ['b-config', 'b-weights']);
    fs.mkdirSync(D2, { recursive: true });
    const plan = { stores: [{ id: 'ollama', from: rig2.defaultStore, to: path.join(D2, 'ollama'), by: 'farm', only: ST.OLLAMA_PARTS }], notes: [], resumed: false, switched: false, startedAt: null, keepOllama: null };
    const cwd = process.cwd();
    process.chdir(D2);
    let r2;
    try { r2 = await rig2.ops.moveRun(D2, plan, () => {}, { cancelled: () => false }); } finally { process.chdir(cwd); }
    await rig2.ops.refreshStorage();   // its background measure started while D2 was the working folder: let it end
    assert.equal(r2.ok, true, r2.error);
    assert.deepEqual(ollamaNames(path.join(D2, 'ollama')), ['beta:1'], 'copied');
}));

test('storage (review 3, 8): vLLM\'s link is never made to a folder that is not there; a hf a cut left missing comes back', () => {
    const root = tmpDir('hf2');
    try {
        const vroot = path.join(root, 'lol-vllm'); const hf = path.join(vroot, 'hf');
        writeFile(path.join(hf, 'Qwen', 'w.bin'), 'weights');
        const nowhere = path.join(root, 'D', 'vllm', 'hf');
        const r = ST.linkHf(vroot, nowhere);
        assert.equal(r.ok, false);
        assert.match(r.error, /is not there/);
        assert.ok(!fs.lstatSync(hf).isSymbolicLink() && fs.existsSync(path.join(hf, 'Qwen', 'w.bin')), 'hf untouched, never a link to nothing');
        // A cut between the rename and the link, and the new folder gone since: hf comes back from hf.lolmove-old.
        fs.renameSync(hf, `${hf}.lolmove-old`);
        const r2 = ST.linkHf(vroot, nowhere);
        assert.equal(r2.ok, false);
        assert.ok(fs.existsSync(path.join(hf, 'Qwen', 'w.bin')) && !fs.existsSync(`${hf}.lolmove-old`), 'vLLM finds its models again');
    } finally { fs.rmSync(root, { recursive: true, force: true }); }
});

test('storage move (review 4): a llama.cpp model by path inside the moving folder follows it (served from the new place, the list too); Look never offers the farm\'s own files', withStorageRoot('rv4', async (root) => {
    const A = path.join(root, 'A'); const D = path.join(root, 'D');
    const model = path.join(A, 'gguf', 'Mine.gguf'); const proj = path.join(A, 'gguf', 'mmproj-Mine.gguf');
    writeFile(model, 'a model by path'); writeFile(proj, 'its projector');
    const entry = { id: 'mine', label: 'Mine', url: null, path: model, mmproj: proj, sizeGb: 0, mtp: false, note: '' };
    const rig = storageRig(root, { storage: { dir: A }, llamacpp: { enabled: true, model, library: [entry] } });
    rig.lc.child = {}; rig.lc.path = model;
    const r = await rig.move(D);
    assert.equal(r.ok, true, r.error);
    const moved = path.join(D, 'gguf', 'Mine.gguf');
    assert.equal(rig.config.llamacpp.model, moved, 'llama.cpp\'s model points at the new place');
    assert.deepEqual([rig.config.llamacpp.library[0].path, rig.config.llamacpp.library[0].mmproj], [moved, path.join(D, 'gguf', 'mmproj-Mine.gguf')]);
    assert.equal(rig.file().llamacpp.model, moved, 'saved');
    assert.equal(rig.lc.starts[rig.lc.starts.length - 1], moved, 'llama.cpp started again from the new place');
    assert.ok(!rig.lc.failed && !fs.existsSync(model), 'served, and the old copy deleted');
    const look = await rig.ops.storageScan({ dir: path.join(D, 'gguf') });
    assert.deepEqual(look.found.gguf, [], 'the farm\'s own folder: nothing offered');
}));

test('storage move (review 5, C2): the farm\'s Ollama keeps reading its folder when its models were not moved (also with no Ollama answering)', withStorageRoot('rv5', async (root) => {
    const S = path.join(root, 'olS');
    putOllamaModel(S, 'alpha:1', ['alpha-config', 'alpha-weights']);
    // Its folder cannot be told (it lists a model the folder does not hold): its models stay.
    const rig = storageRig(root, { by: 'farm', olStore: S, extraTags: ['ghost:1'] });
    writeFile(path.join(rig.defaultStore, 'blobs', 'x'), 'x');   // the default place exists too, without that model
    rig.ol.store = S;
    const D = path.join(root, 'D');
    rig.config.storage.ollama = null;
    // The farm launched it on S (an earlier "Use this folder" saved before this run):
    rig.config.storage = { dir: null, ollama: S }; require('../src/configFile').patchSection(rig.configPath, 'storage', { ollama: S });
    const r = await rig.move(D);
    assert.equal(r.ok, true, r.error);
    assert.equal(rig.ol.store, S, 'Ollama still reads its folder');
    assert.equal(rig.config.storage.ollama, S); assert.equal(rig.file().storage.ollama, S, 'and keeps it at every start (saved)');
    assert.deepEqual(ollamaNames(S), ['alpha:1']);
    // No Ollama of this computer answered at the start (ollamaRunBy null): the next farm start reads the same folder.
    const root2 = path.join(root, 'two');
    const rig2 = storageRig(root2, { by: null });
    putOllamaModel(rig2.defaultStore, 'beta:1', ['b-config', 'b-weights']);
    const r2 = await rig2.move(path.join(root2, 'D'));
    assert.equal(r2.ok, true, r2.error);
    assert.equal(rig2.file().storage.ollama, rig2.defaultStore, 'storage.ollama names the folder it read');
}));

test('storage move (review 6, M3): Finish never deletes the Ollama app\'s old folder when the Ollama answering is the farm\'s own', withStorageRoot('rv6', async (root) => {
    const rig = storageRig(root, { by: 'other' });
    const A = rig.defaultStore; rig.logStore = A;
    putOllamaModel(A, 'alpha:1', ['alpha-config', 'alpha-weights']);
    const D = path.join(root, 'D');
    const r = await rig.move(D);
    assert.equal(r.ok, true, r.error);
    assert.deepEqual(rig.journal().stores.filter((s) => !s.done).map((s) => [s.id, s.by]), [['ollama', 'other']], 'waiting for the app');
    // The app quit; the farm restarted and started its own Ollama, on <D>/ollama.
    const rig2 = storageRig(root, { by: 'farm', olStore: path.join(D, 'ollama') });
    rig2.ops.storageFinish();
    const v = await rig2.waitDl();
    assert.equal(v.ok, false);
    assert.match(v.error, /farm's own, not the Ollama app/);
    assert.deepEqual(ollamaNames(A), ['alpha:1'], 'the app\'s folder is whole');
    assert.equal(rig2.ops.storageAdminState().move.left[0].by, 'other', 'never read again as the farm\'s');
}));

test('storage (review 7): deleteMoved deletes nothing when the two folders are one, links included', async () => {
    const root = tmpDir('rv7');
    try {
        const A = path.join(root, 'A'); const B = path.join(root, 'B');
        writeFile(path.join(A, 'w.bin'), 'weights');
        fs.symlinkSync('w.bin', path.join(A, 'cur'), 'file');   // a relative link, as Hugging Face's caches have
        fs.symlinkSync(A, B, 'junction');                       // the same folder under a second name
        const d = await ST.deleteMoved(A, B);
        assert.equal(d.deleted, 0);
        assert.match(d.refused, /one folder/);
        assert.ok(fs.lstatSync(path.join(A, 'cur')).isSymbolicLink() && fs.existsSync(path.join(A, 'w.bin')), 'the link and the file are there');
        // One inside the other, through a link: refused too.
        const d2 = await ST.deleteMoved(A, path.join(B, 'sub'));
        assert.equal(d2.deleted, 0);
        fs.rmSync(B, { recursive: true, force: true });
    } finally { fs.rmSync(root, { recursive: true, force: true }); }
});

test('storage move (review 8, M1): Finish makes vLLM\'s link a cut move left unmade — its copy checked, vLLM stopped for it and started again', withStorageRoot('rv8', async (root) => {
    const vroot = path.join(root, 'lol-vllm'); const D = path.join(root, 'D'); const to = path.join(D, 'vllm', 'hf');
    writeFile(path.join(vroot, 'hf', 'Qwen', 'w.bin'), 'weights');
    writeFile(path.join(to, 'Qwen', 'w.bin'), 'weights');
    const rig = storageRig(root, { storage: { dir: D }, vllm: { enabled: true } });
    ST.writeJournal(rig.configPath, { to: D, startedAt: Date.now() - 1000, switched: true, stores: [{ id: 'vllm', from: path.join(vroot, 'hf'), to, root: vroot, only: ['Qwen'], aside: true, written: {} }] });
    rig.ops.storageFinish();
    const v = await rig.waitDl();
    assert.equal(v.ok, true, v.error);
    assert.ok(fs.lstatSync(path.join(vroot, 'hf')).isSymbolicLink() && fs.realpathSync(path.join(vroot, 'hf')) === fs.realpathSync(to), 'hf leads to the new folder');
    assert.deepEqual(rig.vllmCalls, ['stop vllm', 'start'], 'never renamed under a running vLLM');
    assert.ok(!fs.existsSync(path.join(vroot, 'hf.lolmove-old', 'Qwen', 'w.bin')), 'then the old copy went');
    assert.equal(rig.journal(), null);
    // A copy that is not there: no link to it, nothing renamed.
    const root2 = path.join(root, 'two'); const vroot2 = path.join(root2, 'lol-vllm'); const D2 = path.join(root2, 'D');
    writeFile(path.join(vroot2, 'hf', 'Qwen', 'w.bin'), 'weights');
    const rig2 = storageRig(root2, { storage: { dir: D2 } });
    ST.writeJournal(rig2.configPath, { to: D2, startedAt: Date.now(), switched: true, stores: [{ id: 'vllm', from: path.join(vroot2, 'hf'), to: path.join(D2, 'vllm', 'hf'), root: vroot2, only: ['Qwen'], aside: true, written: {} }] });
    rig2.ops.storageFinish();
    await rig2.waitDl();
    assert.ok(!fs.lstatSync(path.join(vroot2, 'hf')).isSymbolicLink() && fs.existsSync(path.join(vroot2, 'hf', 'Qwen', 'w.bin')));
}));

test('storage move (review 9, C1): a second move of vLLM\'s weights frees the first move\'s folder, never a leftover hf.lolmove-old; only the list\'s folders move', withStorageRoot('rv9', async (root) => {
    const vroot = path.join(root, 'lol-vllm'); const F = path.join(root, 'F', 'vllm', 'hf'); const G = path.join(root, 'G');
    writeFile(path.join(F, 'Qwen', 'w.bin'), 'weights-F');
    writeFile(path.join(F, 'Shared', 'other.bin'), 'not a model of the list');
    fs.mkdirSync(vroot, { recursive: true });
    fs.symlinkSync(F, path.join(vroot, 'hf'), 'junction');
    writeFile(path.join(vroot, 'hf.lolmove-old', 'Qwen', 'w.bin'), 'leftover!');   // the same size, kept by the first move
    const rig = storageRig(root, { storage: { dir: path.join(root, 'F') }, vllm: { library: [{ id: 'qwen', label: 'Qwen', repo: 'x/Qwen', folder: 'Qwen' }] } });
    rig.vllmHf = { root: vroot, hf: path.join(vroot, 'hf'), real: fs.realpathSync(F), to: path.join(G, 'vllm', 'hf') };
    const r = await rig.move(G);
    assert.equal(r.ok, true, r.error);
    assert.equal(fs.realpathSync(path.join(vroot, 'hf')), fs.realpathSync(path.join(G, 'vllm', 'hf')));
    assert.equal(fs.readFileSync(path.join(vroot, 'hf.lolmove-old', 'Qwen', 'w.bin'), 'utf8'), 'leftover!', 'the leftover is never deleted');
    assert.match(r.message, /hf\.lolmove-old is left from an earlier move/);
    assert.ok(!fs.existsSync(path.join(F, 'Qwen', 'w.bin')), 'the first move\'s folder is freed');
    assert.ok(fs.existsSync(path.join(F, 'Shared', 'other.bin')) && !fs.existsSync(path.join(G, 'vllm', 'hf', 'Shared')), 'what is not the list\'s stays where it is, not copied');
}));

test('storage move (review C1): only Ollama\'s blobs and manifests move; what else is in its folder stays, named in the question', withStorageRoot('rvc1', async (root) => {
    const rig = storageRig(root, { by: 'farm' });
    const A = rig.defaultStore;
    putOllamaModel(A, 'alpha:1', ['alpha-config', 'alpha-weights']);
    writeFile(path.join(A, 'comfy', 'ckpt.safetensors'), 'another app\'s checkpoint');
    writeFile(path.join(A, 'notes.txt'), 'mine');
    const D = path.join(root, 'D');
    const dry = await rig.ops.storageMove({ dir: D, dryRun: true });
    assert.equal(dry.ok, true, dry.error);
    assert.ok(dry.notes.some((n) => /Left where it is in .*: comfy, notes\.txt/.test(n)), dry.notes.join(' | '));
    const r = await rig.move(D);
    assert.equal(r.ok, true, r.error);
    assert.ok(fs.existsSync(path.join(A, 'comfy', 'ckpt.safetensors')) && fs.existsSync(path.join(A, 'notes.txt')), 'never deleted');
    assert.ok(!fs.existsSync(path.join(D, 'ollama', 'comfy')) && !fs.existsSync(path.join(D, 'ollama', 'notes.txt')), 'never copied');
    assert.deepEqual(ollamaNames(path.join(D, 'ollama')), ['alpha:1']);
}));

test('storage move (review M5): a folder lent with "Use this folder" never moves by itself, and Ollama never prunes in it', withStorageRoot('rvm5', async (root) => {
    const L = path.join(root, 'lent');
    putOllamaModel(L, 'alpha:1', ['alpha-config', 'alpha-weights']);
    writeFile(path.join(root, 'cfg', 'lol.config.json'), JSON.stringify({ storage: { ollama: L } }));
    const rig = storageRig(root, { by: 'farm', olStore: L });
    const D = path.join(root, 'D');
    const r = await rig.move(D);
    assert.equal(r.ok, true, r.error);
    assert.deepEqual(ollamaNames(L), ['alpha:1'], 'the lent folder is whole');
    assert.equal(rig.file().storage.ollama, L);
    assert.equal(rig.ol.store, L);
    assert.deepEqual(ST.ollamaEnv({ dir: D, ollama: L }), { OLLAMA_MODELS: L, OLLAMA_NOPRUNE: '1' });
    // On the person's own choice (the Ollama card's button), it moves in.
    const r2 = await rig.move(D, { moveLent: true });
    assert.equal(r2.ok, true, r2.error);
    assert.deepEqual(ollamaNames(path.join(D, 'ollama')), ['alpha:1']);
}));

test('storage move (review M4): the switch writes the folder\'s marker; a folder without it is missing: said, and nothing downloads into it', withStorageRoot('rvm4', async (root) => {
    const A = path.join(root, 'A'); const D = path.join(root, 'D');
    writeFile(path.join(A, 'gguf', 'x.gguf'), 'x');
    const rig = storageRig(root, { storage: { dir: A } });
    const r = await rig.move(D);
    assert.equal(r.ok, true, r.error);
    assert.ok(fs.existsSync(path.join(D, ST.MARKER)), 'the marker');
    // Unplugged: the folder (and its marker) gone.
    fs.rmSync(D, { recursive: true, force: true });
    ST.useStorage({ storage: { dir: D } });
    assert.match(ST.missingText(), /The model folder .* is missing \(is its drive plugged in\?\)/);
    await assert.rejects(require('../src/ollama').downloadGguf('https://huggingface.co/x/y/resolve/main/m.gguf'), /is missing/);
    assert.ok(!fs.existsSync(D), 'nothing recreated it');
    const reg = require('../src/plugins/registry');
    const stt = reg.makeServices().find((s) => s.id === 'stt');
    const res = await stt.start({ ...defaultConfig() }, { log: quietLog, pluginKey: () => 'k' });
    assert.equal(res.ok, false); assert.match(res.message, /is missing/);
    assert.ok(!fs.existsSync(D));
    const up = fs.readFileSync(path.join(__dirname, '..', 'src', 'commands', 'up.js'), 'utf8');
    assert.ok(/storageMod\.missingFor\(env\.OLLAMA_MODELS\)/.test(up), 'no Ollama started on it');
    const inst = fs.readFileSync(path.join(__dirname, '..', 'src', 'commands', 'install.js'), 'utf8');
    assert.ok(/const missing = require\('\.\.\/storage'\)\.missingText\(\);\n    if \(missing\) \{ log\.err\(missing\); return 1; \}/.test(inst), 'lol install downloads nothing');
}));

test('storage move (review): Stop while the switch waits its turn — nothing switched, nothing deleted; Stop during the switch is refused with a sentence', withStorageRoot('rvstop', async (root) => {
    const A = path.join(root, 'A'); const D = path.join(root, 'D');
    writeFile(path.join(A, 'gguf', 'x.gguf'), 'the model');
    const rig = storageRig(root, { storage: { dir: A } });
    let release; const gate = new Promise((r) => { release = r; });
    rig.jobs.serialize(() => gate);   // another job runs: the switch waits behind it
    const s = await rig.ops.storageMove({ dir: D });
    assert.equal(s.ok, true, s.error);
    for (let i = 0; i < 400 && !fs.existsSync(path.join(D, 'gguf', 'x.gguf')); i++) await new Promise((r) => setTimeout(r, 5));
    await new Promise((r) => setTimeout(r, 50));
    assert.equal(rig.jobs.cancel('download').ok, true);
    release();
    const v = await rig.waitDl();
    assert.equal(v.ok, false); assert.match(v.error, /Stopped\. Nothing was switched/);
    assert.equal(rig.config.storage.dir, A); assert.equal(rig.file().storage.dir, A);
    assert.ok(fs.existsSync(path.join(A, 'gguf', 'x.gguf')));
    // The switch itself cannot be stopped halfway: the bar's Stop says so instead of doing nothing.
    const jobs = makeJobs({ logger: quietLog });
    let inSwitch = true;
    jobs.runDownload('move', 'Moving', () => new Promise((r) => setTimeout(r, 20)), { cancel: () => {}, canCancel: () => (inSwitch ? 'The switch is running and cannot be stopped halfway: it takes about a minute.' : null) });
    const c = jobs.cancel('download');
    assert.equal(c.ok, false); assert.match(c.error, /cannot be stopped halfway/);
    inSwitch = false;
}));

test('storage move (review): an old file that cannot be deleted (in use) keeps its store on the list for Finish, said as in use', withStorageRoot('rvbusy', async (root) => {
    const A = path.join(root, 'A'); const D = path.join(root, 'D');
    writeFile(path.join(A, 'gguf', 'x.gguf'), 'x'); writeFile(path.join(A, 'gguf', 'y.gguf'), 'y');
    const rig = storageRig(root, { storage: { dir: A } });
    const held = path.join(A, 'gguf', 'y.gguf');
    const unlink = fs.promises.unlink;
    fs.promises.unlink = async (p) => { if (path.resolve(p) === path.resolve(held)) throw Object.assign(new Error('busy'), { code: 'EBUSY' }); return unlink(p); };
    let r;
    try { r = await rig.move(D); } finally { fs.promises.unlink = unlink; }
    assert.equal(r.ok, true, r.error);
    assert.match(r.message, /could not be deleted \(in use\)/);
    assert.deepEqual(rig.journal().stores.filter((s) => !s.done).map((s) => s.id), ['gguf'], 'kept for Finish');
    rig.ops.storageFinish();
    const v = await rig.waitDl();
    assert.equal(v.ok, true, v.error);
    assert.ok(!fs.existsSync(held) && rig.journal() === null, 'Finish deleted it once free');
}));

test('storage (review): the config and the journal reach the disk (fsync) before anything is deleted', () => {
    const root = tmpDir('fsync');
    const sync = fs.fsyncSync; const ren = fs.renameSync; const seq = [];
    const cfg = path.join(root, 'lol.config.json');
    writeFile(cfg, '{}');
    try {
        fs.fsyncSync = (fd) => { seq.push('fsync'); return sync(fd); };
        fs.renameSync = (a, b) => { seq.push('rename'); return ren(a, b); };
        require('../src/configFile').patchConfigFile(cfg, (raw) => { raw.storage = { dir: 'X' }; return raw; });
        assert.deepEqual(seq.slice(0, 2), ['fsync', 'rename'], 'the config');
        seq.length = 0;
        ST.writeJournal(cfg, { to: 'X', stores: [] });
        assert.deepEqual(seq.slice(0, 2), ['fsync', 'rename'], 'the journal');
    } finally { fs.fsyncSync = sync; fs.renameSync = ren; fs.rmSync(root, { recursive: true, force: true }); }
});

test('storage (review): a pull in progress (Ollama\'s -partial blobs) is never copied, never deleted', async () => {
    const root = tmpDir('partial');
    try {
        writeFile(path.join(root, 'blobs', `sha256-${'a'.repeat(64)}-partial`), 'half');
        writeFile(path.join(root, 'blobs', `sha256-${'a'.repeat(64)}-partial-0`), 'part');
        writeFile(path.join(root, 'blobs', `sha256-${'b'.repeat(64)}`), 'whole');
        assert.deepEqual((await ST.listFiles(root)).map((f) => path.basename(f.rel)), [`sha256-${'b'.repeat(64)}`]);
    } finally { fs.rmSync(root, { recursive: true, force: true }); }
});

test('storage move (review): a recorded Ollama process number that is another program\'s now is never killed', withStorageRoot('rvpid', async (root) => {
    const rig = storageRig(root, { by: 'farm' });
    putOllamaModel(rig.defaultStore, 'alpha:1', ['a-config', 'a-weights']);
    rig.pidIsOllama = false;
    const r = await rig.move(path.join(root, 'D'));
    assert.equal(r.ok, true, r.error);
    assert.equal(rig.ol.kills, 0, 'not killed');
    const p = require('../src/proc');
    assert.equal(await p.isOllamaProcess(process.pid), false, 'this test\'s own process is not an Ollama');
}));

test('a recorded process number is killed only while this farm\'s program holds it (review n° 30: a restart or a logout skips `lol down`)', async () => {
    const p = require('../src/proc');
    const root = path.join(os.tmpdir(), 'Lol Farm', 'farm');
    const farm = root.toUpperCase();   // as a command line may spell it: another case, backslashes on Windows
    const lines = {
        501: `"${farm}${path.sep}.venv${path.sep}Scripts${path.sep}litellm.exe" --port 4001`,
        502: '"C:\\Program Files\\Editor\\editor.exe" notes.txt',
        503: null,
        504: `${farm}-old${path.sep}.venv${path.sep}python.exe -m searx.webapp`,
        601: 'C:\\WINDOWS\\system32\\cmd.exe /d /s /c "ollama serve"',
        602: '"C:\\Users\\me\\AppData\\Local\\Programs\\Ollama\\ollama app.exe"',
    };
    // The reader as PowerShell answers: one "<pid><TAB><command line>" a line, nothing for a number it cannot read.
    const run = (cmd, args, opts, cb) => cb(null, Object.entries(lines).filter(([, c]) => c).map(([n, c]) => `${n}\t${c}`).join('\r\n'));
    const { rt, strangers } = await p.ownRuntime({
        litellmPid: 501, searxngPid: 502, extractPid: 503, classifyPid: 504, sttPid: null, busPid: 777, ollamaPids: [601, 602],
        vllm: { root: '/home/me/lol-vllm' },
    }, { root, platform: 'win32', run, alive: (n) => n !== 777 });
    assert.equal(rt.litellmPid, 501, 'LiteLLM from the farm\'s own venv: still the farm\'s');
    assert.equal(rt.searxngPid, null, 'a person\'s editor holding the number: never the farm\'s');
    assert.equal(rt.extractPid, null, 'a number whose program cannot be read: left alone');
    assert.equal(rt.classifyPid, null, 'a folder whose name only begins like the farm\'s: not the farm');
    assert.equal(rt.busPid, null, 'a number nothing holds any more');
    assert.deepEqual(rt.ollamaPids, [601], 'the farm\'s Ollama, started through cmd.exe; never the Ollama app');
    assert.deepEqual(rt.vllm, { root: '/home/me/lol-vllm' }, 'vLLM is no pid: kept for `lol down`');
    assert.deepEqual(strangers.sort(), [502, 503, 504, 602], 'the live ones left alone are named, for the log');
    // An operator's own llama.cpp build (config llamacpp.binDir) serves from outside the farm's folder: still the farm's.
    const bin = path.join(os.tmpdir(), 'llama.cpp', 'build', 'bin');
    const withBin = await p.ownRuntime({ llamacppPid: 701, embedPid: 702 }, { root, dirs: [bin, null], platform: 'win32', alive: () => true,
        run: (cmd, args, opts, cb) => cb(null, `701\t"${bin}${path.sep}llama-server.exe" --port 8081\r\n702\t"${bin}-2${path.sep}llama-server.exe"`) });
    assert.equal(withBin.rt.llamacppPid, 701, 'the server of the configured llama.cpp folder');
    assert.equal(withBin.rt.embedPid, null, '…and not one of a folder that only begins like it');
    // The reader itself failed: nothing is killed, and the caller is told it could not tell (`lol up` still refuses).
    const failed = await p.ownRuntime({ litellmPid: 501 }, { root, platform: 'win32', alive: () => true, run: (cmd, args, opts, cb) => cb(new Error('WMI'), '') });
    assert.equal(failed.rt.litellmPid, null, 'not killed');
    assert.equal(failed.unsure, true, 'and said: the process list did not answer');
    assert.equal(withBin.unsure, false);
    // The farm's folder is not enough: a program that began after the record was written took a number given again (a
    // person's own Basalt, started by hand from the farm's release). Told by PowerShell, in ms; an older record has no date.
    const T = 1767135600000; const began = (cmd, args, opts, cb) => cb(null, `801\t${T - 5000}\t${farm}${path.sep}a.exe\r\n802\t${T + 3600000}\t${farm}${path.sep}a.exe\r\n803\t${T + 3600000}\tollama serve\r\n804\t\t${farm}${path.sep}a.exe`);
    const rec = { litellmPid: 801, basaltPid: 802, sttPid: 804, ollamaPids: [803] }; const w = { root, platform: 'win32', alive: () => true, run: began };
    const dated = await p.ownRuntime({ ...rec, savedAt: T }, w);
    assert.deepEqual([dated.rt.litellmPid, dated.rt.basaltPid, dated.rt.sttPid, dated.rt.ollamaPids, dated.strangers], [801, null, 804, [], [802, 803]]);
    assert.equal((await p.ownRuntime(rec, w)).rt.basaltPid, 802);
    // `up`, the `lol up` that wrote it: kept while it runs, however it was typed; another program, or this very process, is not it.
    const ups = { 811: `"C:\\node.exe" "${farm}${path.sep}bin${path.sep}lol.js" up --no-pick`, 812: 'node bin/lol.js up', 813: 'node /usr/bin/lol serve', 814: 'node lol.js down', [process.pid]: 'node bin/lol.js up' };
    const upRun = (cmd, args, opts, cb) => cb(null, Object.entries(ups).map(([n, c]) => `${n}\t${T - 5000}\t${c}`).join('\r\n'));
    const kept = []; for (const up of Object.keys(ups).map(Number)) kept.push((await p.ownRuntime({ up, savedAt: T }, { ...w, run: upRun })).rt.up);
    assert.deepEqual(kept.sort(), [811, 812, 813, null, null]);
    // This computer's own reader tells when a program began.
    const me = (await p.commandLines([process.pid])).started.get(process.pid);
    assert.ok(Math.abs(me - (Date.now() - process.uptime() * 1000)) < 5000, `began ${me}`);
    // Whatever it recorded is ended, the next engine or plugin without a line here: one list (two had each forgotten some).
    const upSrc = fs.readFileSync(path.join(__dirname, '..', 'src', 'commands', 'up.js'), 'utf8');
    const names = [...upSrc.slice(upSrc.indexOf('const writeRuntimeState = ')).split('});')[0].matchAll(/(\w+Pid):/g)].map((m) => m[1]);
    assert.ok(names.includes('basaltPid') && names.includes('svgPid') && names.length >= 11, names.join());
    const ended = []; await p.endRecorded({ ...Object.fromEntries(names.map((n, i) => [n, 900 + i])), kokoroPid: null, ollamaPids: [990], vllm: { root: '/x' }, proxyPort: 4000 }, { kill: async (n) => { ended.push(n); } });
    assert.deepEqual(ended, [...names.map((n, i) => 900 + i).filter((n, i) => names[i] !== 'kokoroPid'), 990]);
    // Linux: /proc's NUL-separated command line.
    const lx = await p.commandLines([21], { platform: 'linux', readFile: () => '/srv/lol/farm/.venv/bin/python\0-m\0searx.webapp\0' });
    assert.equal(lx.get(21), '/srv/lol/farm/.venv/bin/python -m searx.webapp');
    // The farm's own Ollama on Windows is a cmd.exe wrapper: isOllamaProcess reads the command line, not the name.
    assert.equal(await p.isOllamaProcess(process.pid), false, 'this test\'s own process is not an Ollama');
});

test('lol down and lol up\'s stale-run reap kill only what ownRuntime kept of the record (review n° 30 H1; night n° 49: each use undone, no test failed)', () => {
    const src = (f) => fs.readFileSync(path.join(__dirname, '..', 'src', 'commands', f), 'utf8');
    const down = src('down.js');
    const read = down.indexOf('const recorded = readRuntime();'), own = down.indexOf('= await ownRuntime(recorded'), kill = down.indexOf('killTree(');
    assert.ok(read > 0 && own > read && kill > own, 'lol down: the record read, then sorted by ownRuntime, then the kills');
    assert.ok(/const \{ rt, strangers, unsure \} = await ownRuntime\(recorded,/.test(down), 'what it kills is what ownRuntime kept (rt)');
    assert.ok(!/killTree\(recorded\b/.test(down), 'never a number straight from the record');
    const up = src('up.js');
    assert.ok(/const \{ rt: existing, strangers, unsure \} = await ownRuntime\(recorded,/.test(up), 'lol up: the last run\'s record sorted by ownRuntime');
    assert.ok(/await endRecorded\(existing\);/.test(up) && !/endRecorded\((?!existing\))/.test(up), 'its stale-run reap kills only those');
});

test('lol up starts vLLM beside LiteLLM, the plugins and the panel, gated on the farm going public, except with speech output on (FARM_START step 1, 04030e5d; night n° 49: undone, no test failed)', () => {
    const up = fs.readFileSync(path.join(__dirname, '..', 'src', 'commands', 'up.js'), 'utf8');
    assert.ok(/if \(\(vllmBootJob === 'start' \|\| vllmBootJob === 'restart'\) && !\(config\.tts && config\.tts\.enabled\)\) \{\s*vllmEarly = true;[^\n]*\n[^\n]*\n\s*startVllmJob\('Starting vLLM', \{ gate: bootPublic \}\);/.test(up),
        'the early start, and not with Kokoro, which loads on the GPU later and is reserved by nothing');
    assert.ok(up.indexOf('vllmEarly = true;') < up.indexOf('async function learnVision()'), 'before the routing writes that restart LiteLLM');
});

test('the process list is read as UTF-8 on Windows: a farm under C:\\Users\\Élève keeps its own programs (review n° 30 H1, e33a8980; night n° 49: undone, no test failed)', async () => {
    const p = require('../src/proc');
    let seen = null;
    const lines = await p.commandLines([123], { platform: 'win32', run: (cmd, args, opts, cb) => { seen = { cmd, args, opts }; cb(null, '123\t"C:\\Users\\Élève\\LlmOnLan\\farm\\.venv\\Scripts\\python.exe" -m searx.webapp\r\n'); } });
    assert.equal(seen.cmd, 'powershell.exe');
    assert.match(seen.args[seen.args.length - 1], /^\[Console\]::OutputEncoding = \[Text\.Encoding\]::UTF8; /, 'PowerShell told to write UTF-8 into the pipe (it writes the console\'s code page otherwise: É came back as �)');
    assert.equal(seen.opts.encoding, 'utf8');
    assert.match(lines.get(123), /Élève/);
});

test('lol up kills the Ollama it started only while that number is still an Ollama: every loop over its numbers checks first (review n° 30 H1\'s sibling, c19d5fab)', () => {
    // No exit listener drops an Ollama's number when it dies, so hours later the number may be another program's. Night
    // n° 49: the two shutdown loops undone to a bare killTree, no test failed.
    const up = fs.readFileSync(path.join(__dirname, '..', 'src', 'commands', 'up.js'), 'utf8');
    const loops = up.match(/for \(const pid of oll\.spawnedPids\)[\s\S]{0,400}?killTree\(pid\)/g) || [];
    assert.ok(loops.length >= 3, `shutdown, onProxyExit and stopFarmOllama each kill what the run started (${loops.length} found)`);
    for (const l of loops) assert.match(l, /isOllama(Process|Pid)\(pid\)/, `checked before the kill: ${l.split('\n')[0].trim()}`);
});

test('storage (review): Add and Use refused while the models move; a folder on another computer refused', withStorageRoot('rvuse', async (root) => {
    const rig = storageRig(root, {});
    let release; const gate = new Promise((r) => { release = r; });
    rig.jobs.runDownload('move', 'Moving the models', () => gate);
    const u = await rig.ops.storageUse({ ollama: rig.defaultStore });
    assert.equal(u.ok, false); assert.match(u.error, /moving/);
    release(); await rig.waitDl();
    if (process.platform === 'win32') {
        const s = await rig.ops.storageScan({ dir: '\\\\nas\\share\\models' });
        assert.equal(s.ok, false); assert.match(s.error, /another computer of the network/);
    }
    const net = await ST.networkFolder('Z:\\models', { platform: 'win32', run: async () => ({ ok: true, out: '4\r\n' }) });
    assert.match(net, /another computer of the network/, 'a mapped network drive (DriveType 4)');
    assert.equal(await ST.networkFolder('Y:\\models', { platform: 'win32', run: async () => ({ ok: true, out: '3' }) }), null, 'a local drive');
    assert.equal(await ST.networkFolder('\\\\wsl.localhost\\Ubuntu\\home', { platform: 'win32' }), null, 'WSL\'s share is this computer');
    const mi = '22 1 259:2 / / rw - ext4 /dev/nvme0n1p2 rw\n90 22 0:51 / /mnt/nas rw shared:5 - nfs4 nas:/export rw\n91 22 0:52 / /mnt/box rw - fuse.sshfs me@box: rw\n';
    assert.match(await ST.networkFolder('/mnt/nas/models', { platform: 'linux', mountinfo: mi }), /another computer/);
    assert.match(await ST.networkFolder('/mnt/box/m', { platform: 'linux', mountinfo: mi }), /another computer/);
    assert.equal(await ST.networkFolder('/data/models', { platform: 'linux', mountinfo: mi }), null);
    // Windows drops a dot or a space at the end of a name: refused.
    if (process.platform === 'win32') assert.match(ST.checkDir('F:\\models.').error, /cannot end with a dot or a space/);
}));

test('storage move (review): Ollama not answering — the move refuses instead of guessing its folder', withStorageRoot('rvnoans', async (root) => {
    const rig = storageRig(root, { by: 'farm' });
    putOllamaModel(rig.defaultStore, 'alpha:1', ['a-config', 'a-weights']);
    rig.ol.answers = false;
    const r = await rig.ops.storageMove({ dir: path.join(root, 'D'), dryRun: true });
    assert.equal(r.ok, false);
    assert.match(r.error, /Ollama did not answer/);
}));

test('document search (review): a file of someone else\'s under its model\'s name, in the chosen folder, is never deleted', withStorageRoot('rvemb', async (root) => {
    const dir = path.join(root, 'D'); writeFile(path.join(dir, ST.MARKER), '{}');
    ST.useStorage({ storage: { dir } });
    const emb = require('../src/embed');
    const p = require('../src/ollama').ggufPathFor(emb.MODEL.url);
    writeFile(p, 'not the model');
    const bin = path.join(root, 'bin'); writeFile(path.join(bin, process.platform === 'win32' ? 'llama-server.exe' : 'llama-server'), 'x');
    const ok = await emb.ensureEmbed({ llamacpp: { binDir: bin }, embed: {} });
    assert.equal(ok, false);
    assert.equal(fs.readFileSync(p, 'utf8'), 'not the model', 'left where it was');
}));

// ---- the owner's decisions of 2026-10-12: the farm sets the Ollama app's Model location; Classify and the voice in the
// folder; the folder is the source of truth ----------------------------------------------------------------------------
test('Ollama app (owner 2026-10-12): its Model location, read and written in its own SQLite settings, the app quit and opened again', async () => {
    const OA = require('../src/ollamaApp');
    const root = tmpDir('oapp');
    try {
        assert.equal(OA.dbPath({ platform: 'win32', env: { LOCALAPPDATA: 'C:\\L' } }), path.join('C:\\L', 'Ollama', 'db.sqlite'));
        assert.equal(OA.dbPath({ platform: 'darwin', home: '/Users/me' }), path.join('/Users/me', 'Library', 'Application Support', 'Ollama', 'db.sqlite'));
        assert.equal(OA.dbPath({ platform: 'linux' }), null, 'Linux: a service, said to the person');
        // A settings file as the app's (app/store/database.go: one row, a models column, WAL), in a scratch folder.
        const db = path.join(root, 'Ollama', 'db.sqlite'); fs.mkdirSync(path.dirname(db), { recursive: true });
        const { DatabaseSync } = require('node:sqlite');
        const d = new DatabaseSync(db);
        d.exec("PRAGMA journal_mode=WAL; CREATE TABLE settings (id INTEGER PRIMARY KEY CHECK (id = 1), expose BOOLEAN NOT NULL DEFAULT 0, models TEXT NOT NULL DEFAULT '', schema_version INTEGER NOT NULL DEFAULT 19); INSERT INTO settings (id) VALUES (1);");
        d.close();
        assert.deepEqual(OA.readSettings(db), { models: '', schema: 19 });
        assert.deepEqual(OA.writeModels(db, 'F:\\LLM\\ollama'), { ok: true, error: null });
        assert.equal(OA.readSettings(db).models, 'F:\\LLM\\ollama');
        // detect: the app's process (Windows: "ollama app.exe"), else not the farm's to change.
        const proc = async (cmd) => ({ ok: true, out: cmd === 'powershell.exe' ? '4321|C:\\Users\\me\\AppData\\Local\\Programs\\Ollama\\ollama app.exe\r\n' : '' });
        const det = await OA.detect({ platform: 'win32', env: { LOCALAPPDATA: root }, run: proc });
        assert.deepEqual([det.ok, det.proc.pid, det.before], [true, 4321, 'F:\\LLM\\ollama']);
        assert.equal((await OA.detect({ platform: 'win32', env: { LOCALAPPDATA: root }, run: async () => ({ ok: true, out: '' }) })).ok, false, 'the app does not run: Ollama started another way');
        assert.match((await OA.detect({ platform: 'win32', env: { LOCALAPPDATA: path.join(root, 'none') }, run: proc })).why, /no settings file/);
        // setModels: quit as its tray does (taskkill without /F), write, open it hidden; the value read back.
        const calls = []; let alive = true; const spawned = [];
        const run = async (cmd, args) => { calls.push([cmd, ...args].join(' ')); if (cmd === 'taskkill') alive = false; return { ok: true, out: '' }; };
        const spawnFn = (cmd, args) => { spawned.push([cmd, ...args].join(' ')); return { unref() {} }; };
        const ok = await OA.setModels('G:\\models', det, { platform: 'win32', run, alive: () => alive, wait: async () => {}, spawnFn, upAgain: async () => true });
        assert.deepEqual(ok, { ok: true, error: null });
        assert.deepEqual(calls, ['taskkill /PID 4321'], 'a close, never /F when it quits');
        assert.deepEqual(spawned, ['C:\\Users\\me\\AppData\\Local\\Programs\\Ollama\\ollama app.exe hidden']);
        assert.equal(OA.readSettings(db).models, 'G:\\models');
        // Ollama not back after it: the old value goes back, the app opened again.
        alive = true; spawned.length = 0;
        const det2 = { ...det, before: 'G:\\models' };
        const bad = await OA.setModels('H:\\nowhere', det2, { platform: 'win32', run: async (c, a) => { if (c === 'taskkill') alive = false; return { ok: true, out: c === 'powershell.exe' ? '' : '' }; }, alive: () => alive, wait: async () => {}, spawnFn, upAgain: async () => false });
        assert.equal(bad.ok, false); assert.match(bad.error, /back as it was/);
        assert.equal(OA.readSettings(db).models, 'G:\\models', 'restored');
        assert.equal(spawned.length, 2, 'opened again each time');
    } finally { fs.rmSync(root, { recursive: true, force: true }); }
});

test('storage move (owner 2026-10-12): the farm points the Ollama app at the new folder itself — after the copy is checked — then deletes the old copy once Ollama reads it', withStorageRoot('oapp2', async (root) => {
    const app = { ok: true, before: '' };
    const rig = storageRig(root, { by: 'other', app });
    const A = rig.defaultStore; rig.logStore = A;
    putOllamaModel(A, 'alpha:1', ['alpha-config', 'alpha-weights']);
    const D = path.join(root, 'D');
    const dry = await rig.ops.storageMove({ dir: D, dryRun: true });
    assert.equal(dry.ollamaApp, true, 'the question says the farm sets it (and that the app restarts)');
    const r = await rig.move(D);
    assert.equal(r.ok, true, r.error);
    assert.deepEqual(rig.appCalls, [path.join(D, 'ollama')], 'set once, to the new folder');
    assert.deepEqual(ollamaNames(path.join(D, 'ollama')), ['alpha:1']);
    assert.deepEqual(ollamaNames(A), [], 'the old copy went, once Ollama read the new folder');
    assert.equal(rig.journal(), null);
    // The app cannot be changed (it would not quit): the old copy stays, the person's step is said.
    const root2 = path.join(root, 'two');
    const rig2 = storageRig(root2, { by: 'other', app: { ok: true, before: '', fail: true } });
    rig2.logStore = rig2.defaultStore;
    putOllamaModel(rig2.defaultStore, 'beta:1', ['b-config', 'b-weights']);
    const r2 = await rig2.move(path.join(root2, 'D'));
    assert.equal(r2.ok, true, r2.error);
    assert.match(r2.message, /did not quit/); assert.match(r2.message, /set Model location to/);
    assert.deepEqual(ollamaNames(rig2.defaultStore), ['beta:1']);
    const src = fs.readFileSync(path.join(__dirname, '..', 'src', 'admin', 'index.html'), 'utf8');
    assert.ok(src.includes('Do NOT change its Model location before the move says it is done'), 'the person told to wait for the copy');
    assert.ok(src.includes('which quits the Ollama app and opens it again'), 'and that the app restarts, when the farm sets it');
}));

test('storage move (owner 2026-10-12): Classify\'s and the voice\'s models move into the folder too (only Laya\'s repo of a shared Hugging Face cache), their services stopped and started from there', withStorageRoot('o3', async (root) => {
    const rig = storageRig(root, {});
    const hub = process.env.HF_HUB_CACHE;
    writeFile(path.join(hub, ST.LAYA_REPO, 'snapshots', 'abc', 'rl_agent_config.json'), '{}');
    writeFile(path.join(hub, ST.LAYA_REPO, 'refs', 'main'), 'abc');
    writeFile(path.join(hub, 'models--another--app', 'model.safetensors'), 'another app\'s');
    writeFile(path.join(ST.DEFAULT.kokoro, 'v1_0', 'kokoro-v1_0.pth'), 'voice');
    writeFile(path.join(ST.DEFAULT.kokoro, 'v1_0', 'config.json'), '{}');
    const svc = { classify: { pid: 1 }, tts: { pid: 2 } }; const seen = [];
    // The services this run started: stopped for the switch, started again from the new folder.
    const ops = makeStorage({ ...rig.ctx, svcById: svc, bringDown: async (s) => { seen.push(`down ${s === svc.classify ? 'classify' : 'tts'}`); }, bringUp: async (s) => { seen.push(`up ${s === svc.classify ? 'classify' : 'tts'}`); return true; } });
    const D = path.join(root, 'D');
    const plan = await ops.planMove(D);
    assert.deepEqual(plan.stores.map((s) => s.id).sort(), ['classify', 'kokoro']);
    const r = await ops.moveRun(D, plan, () => {}, { cancelled: () => false });
    assert.equal(r.ok, true, r.error);
    assert.ok(fs.existsSync(path.join(D, 'classify', ST.LAYA_REPO, 'refs', 'main')) && fs.existsSync(path.join(D, 'kokoro', 'v1_0', 'kokoro-v1_0.pth')));
    assert.ok(!fs.existsSync(path.join(hub, ST.LAYA_REPO)) && fs.existsSync(path.join(hub, 'models--another--app', 'model.safetensors')), 'only Laya\'s repo left the shared cache');
    assert.deepEqual(seen.sort(), ['down classify', 'down tts', 'up classify', 'up tts']);
    // They read it from there: Classify's Hugging Face cache, the voice's MODEL_DIR (absolute).
    let env = null;
    require('../src/classify').spawnClassify({ ...defaultConfig(), proxy: { host: '127.0.0.1' } }, { key: 'k' }, (c, a, o) => { env = o.env; return {}; });
    assert.equal(env.HF_HUB_CACHE, path.join(D, 'classify'));
    require('../src/kokoro').spawnKokoro({ ...defaultConfig(), proxy: { host: '127.0.0.1' } }, { spawnFn: (c, a, o) => { env = o.env; return {}; }, espeak: '' });
    assert.equal(env.MODEL_DIR, path.join(D, 'kokoro'));
    // No folder chosen: Kokoro-FastAPI's own src/models, as before (relative to its api/).
    const saved = ST.DEFAULT.kokoro;
    ST.DEFAULT.kokoro = path.join(__dirname, '..', '.kokoro', 'src', 'api', 'src', 'models');
    ST.useStorage({ storage: { dir: null } });
    try { require('../src/kokoro').spawnKokoro({ ...defaultConfig(), proxy: { host: '127.0.0.1' } }, { spawnFn: (c, a, o) => { env = o.env; return {}; }, espeak: '' }); }
    finally { ST.DEFAULT.kokoro = saved; }
    assert.equal(env.MODEL_DIR, 'src/models');
}));

test('storage (owner 2026-10-12): the folder is the source of truth — a .gguf dropped into it joins the llama.cpp list, one deleted leaves it; vLLM\'s hf/ folders likewise', withStorageRoot('o4', async (root) => {
    const D = path.join(root, 'D');
    const rig = storageRig(root, { storage: { dir: D } });
    writeFile(path.join(D, 'gguf', 'Dropped-Q4.gguf'), 'a model');
    writeFile(path.join(D, 'gguf', 'mmproj-F16.gguf'), 'its projector');   // not a model of its own
    await rig.ops.refreshStorage(true);
    const lib = () => (rig.config.llamacpp.library || []).filter((e) => e.path).map((e) => path.basename(e.path));
    assert.deepEqual(lib(), ['Dropped-Q4.gguf'], 'in the list without an Add');
    fs.rmSync(path.join(D, 'gguf', 'Dropped-Q4.gguf'));
    await rig.ops.refreshStorage(true);
    assert.deepEqual(lib(), [], 'deleted from the folder: out of the list');
    assert.deepEqual((rig.file().llamacpp || {}).library.filter((e) => e.path), [], 'and from the saved list');
    // No folder chosen: nothing changes (today's behaviour).
    const root2 = path.join(root, 'two');
    const rig2 = storageRig(root2, {});
    writeFile(path.join(ST.DEFAULT.gguf, 'Other.gguf'), 'x');
    await rig2.ops.refreshStorage(true);
    assert.deepEqual((rig2.config.llamacpp.library || []).filter((e) => e.path), []);
    // vLLM: the model folders status.sh found in hf/ are the list (a folder dropped in joins, one gone leaves).
    const st = V.parseStatus('home=/home/me\narch=x86_64\nroot=/x\nmodel=Dropped-NVFP4 9000000 vision=1 native=32768 partial=0\nmodel=Blind-NVFP4 9000000 vision=0 native=32768 partial=0\nmodel=Half 10 vision=0 native= partial=1\n');
    const base = [{ id: 'qwen', label: 'Qwen', repo: 'nvidia/Qwen3.6-35B-A3B-NVFP4', folder: null }, { id: 'gone', label: 'Gone', folder: 'Gone', repo: null, path: null }];
    const s = V.syncFolderEntries(base, st, { keepId: 'qwen' });
    assert.equal(s.changed, true);
    assert.deepEqual(s.library.map((e) => e.folder || e.repo), ['nvidia/Qwen3.6-35B-A3B-NVFP4', 'Dropped-NVFP4'], 'joined; the one gone left; a half download is not a model yet; a downloadable one stays; a blind one never joins (2026-12-18)');
    assert.equal(V.syncFolderEntries(s.library, st).changed, false, 'nothing more to do');
    const upSrc = fs.readFileSync(path.join(__dirname, '..', 'src', 'commands', 'up.js'), 'utf8');
    assert.ok(/if \(config\.storage\.dir && !storageMod\.missingText\(\) && vllmProbe && vllmProbe\.st\)/.test(upSrc), 'after each check of vLLM, only with a folder chosen');
}));

test('storage (owner 2026-10-12): a .gguf found elsewhere moves into the farm\'s folder on a click — copied, checked, the list following it, then deleted where it was', withStorageRoot('o4b', async (root) => {
    const D = path.join(root, 'D'); const E = path.join(root, 'elsewhere');
    writeFile(path.join(E, 'Mine-00001-of-00002.gguf'), 'part one'); writeFile(path.join(E, 'Mine-00002-of-00002.gguf'), 'part two');
    writeFile(path.join(E, 'mmproj-Mine.gguf'), 'projector'); writeFile(path.join(E, 'unrelated.txt'), 'stays');
    const entry = { id: 'mine', label: 'Mine', url: null, path: path.join(E, 'Mine-00001-of-00002.gguf'), mmproj: path.join(E, 'mmproj-Mine.gguf'), sizeGb: 0, mtp: false, note: '' };
    const rig = storageRig(root, { storage: { dir: D }, llamacpp: { library: [entry] } });
    const look = await rig.ops.storageScan({ dir: E });
    assert.equal(look.into, D); assert.equal(look.found.gguf[0].canMoveIn, true);
    const r = await rig.ops.storageMoveIn({ gguf: [{ path: entry.path }] });
    assert.equal(r.ok, true, r.error);
    const v = await rig.waitDl();
    assert.equal(v.ok, true, v.error);
    for (const n of ['Mine-00001-of-00002.gguf', 'Mine-00002-of-00002.gguf', 'mmproj-Mine.gguf']) {
        assert.ok(fs.existsSync(path.join(D, 'gguf', n)) && !fs.existsSync(path.join(E, n)), n);
    }
    assert.ok(fs.existsSync(path.join(E, 'unrelated.txt')), 'nothing else touched');
    const e = rig.config.llamacpp.library.find((x) => x.id === 'mine');
    assert.deepEqual([e.path, e.mmproj], [path.join(D, 'gguf', 'Mine-00001-of-00002.gguf'), path.join(D, 'gguf', 'mmproj-Mine.gguf')], 'the list follows');
    assert.equal(rig.file().llamacpp.library.find((x) => x.id === 'mine').path, e.path, 'saved');
    assert.equal(rig.config.llamacpp.library.filter((x) => x.path && x.path.includes('Mine-00001')).length, 1, 'not listed twice');
}));

test('storage (review 2026-12-03 L18): a Move into the farm\'s folder names an original it could not delete (in use), and deletes the rest', withStorageRoot('o4c', async (root) => {
    const D = path.join(root, 'D'); const E = path.join(root, 'elsewhere');
    writeFile(path.join(E, 'Held-00001-of-00002.gguf'), 'part one'); writeFile(path.join(E, 'Held-00002-of-00002.gguf'), 'part two');
    const entry = { id: 'held', label: 'Held', url: null, path: path.join(E, 'Held-00001-of-00002.gguf'), mmproj: null, sizeGb: 0, mtp: false, note: '' };
    const rig = storageRig(root, { storage: { dir: D }, llamacpp: { library: [entry] } });
    const held = path.join(E, 'Held-00002-of-00002.gguf');
    const unlink = fs.promises.unlink;   // another program holds part two open (Windows refuses its delete)
    fs.promises.unlink = async (p) => { if (path.resolve(String(p)) === path.resolve(held)) { const e = new Error('EBUSY: resource busy or locked'); e.code = 'EBUSY'; throw e; } return unlink(p); };
    try {
        const r = await rig.ops.storageMoveIn({ gguf: [{ path: entry.path }] });
        assert.equal(r.ok, true, r.error);
        const v = await rig.waitDl();
        assert.equal(v.ok, true, v.error);
        assert.ok(String(v.message || '').includes(`Still in use, so not deleted (delete them once nothing uses them): ${held}.`), v.message);
    } finally { fs.promises.unlink = unlink; }
    assert.ok(fs.existsSync(held) && !fs.existsSync(path.join(E, 'Held-00001-of-00002.gguf')), 'the held part stays, the other is deleted');
    assert.ok(fs.existsSync(path.join(D, 'gguf', 'Held-00002-of-00002.gguf')), 'its copy is in the folder');
}));

test('storage (review): the Linux step says Ollama\'s user needs read AND write; shutdown stops only vLLM\'s own install', () => {
    const up = fs.readFileSync(path.join(__dirname, '..', 'src', 'commands', 'up.js'), 'utf8');
    assert.ok(up.includes('let its user read and write that folder'));
    const panel = fs.readFileSync(path.join(__dirname, '..', 'src', 'admin', 'index.html'), 'utf8');
    assert.ok(panel.includes('let its user read and write that folder'));
    assert.ok(/const vllmDl = \(\) => \{ const d = jobs\.downloading\(\); return !!\(d && \(d\.kind === 'install' \|\| d\.kind === 'download'\)\); \};/.test(up) && /if \(vllmDl\(\)\) await vllmMod\.stopInstall\(vllmTarget\);/.test(up), 'a move is not vLLM\'s install');
});

test('storage move (review m11): a vLLM move is refused while an install or a download writes into its folder', withStorageRoot('rvm11', async (root) => {
    const vroot = path.join(root, 'lol-vllm');
    writeFile(path.join(vroot, 'hf', 'Qwen', 'w.bin'), 'w');
    const rig = storageRig(root, { vllm: { library: [{ id: 'qwen', label: 'Qwen', repo: 'x/Qwen', folder: 'Qwen' }] } });
    rig.vllmHf = { root: vroot, hf: path.join(vroot, 'hf'), real: path.join(vroot, 'hf'), to: path.join(root, 'D', 'vllm', 'hf') };
    rig.installing = true;
    const r = await rig.ops.storageMove({ dir: path.join(root, 'D'), dryRun: true });
    assert.equal(r.ok, false);
    assert.match(r.error, /being installed, or a model downloaded/);
}));

// ---- the first setup's model (FIRST_SETUP_PLAN; src/firstModel.js) -----------------------------------------------------
test('first setup: each row of the table at its edges, a Mac and a shared memory at two thirds, no NVIDIA card (FIRST_SETUP_PLAN step 1)', () => {
    const { chooseFirstModel } = require('../src/firstModel');
    const pc = (vramGb, over = {}) => chooseFirstModel({ gpu: 'NVIDIA GeForce RTX 4070', vramGb, ramGb: 64, unified: false, platform: 'win32', arch: 'x64', ...over }).id;
    assert.deepEqual([96, 48, 47, 24, 23, 12, 11, 8, 4].map((gb) => `${gb} ${pc(gb)}`), ['96 qwen4:35b-a3b', '48 qwen4:35b-a3b', '47 gemma4:26b', '24 gemma4:26b',
        '23 gemma4:12b', '12 gemma4:12b', '11 gemma4:e4b', '8 gemma4:e4b', '4 gemma4:e4b']);
    // No card read: none in the computer, or an AMD or Intel one (systemInfo.js: 'Unknown GPU', 0), however much memory.
    assert.equal(pc(0, { gpu: 'Unknown GPU', ramGb: 128 }), 'gemma4:e4b');
    // A Mac says nothing to nvidia-smi: two thirds of its memory. An Intel Mac has no such memory.
    const mac = (ramGb, arch = 'arm64') => pc(0, { gpu: 'Unknown GPU', ramGb, platform: 'darwin', arch });
    assert.deepEqual([8, 16, 18, 32, 36, 64, 72, 96].map((gb) => `${gb} ${mac(gb)}`), ['8 gemma4:e4b', '16 gemma4:e4b', '18 gemma4:12b', '32 gemma4:12b', '36 gemma4:26b', '64 gemma4:26b',
        '72 qwen4:35b-a3b', '96 qwen4:35b-a3b']);
    assert.equal(mac(64, 'x64'), 'gemma4:e4b');
    // A DGX Spark: the graphics share its 119 GB (detectHardware's `unified`, vramGb the whole of it).
    assert.equal(pc(119, { gpu: 'NVIDIA GB10', ramGb: 119, unified: true, platform: 'linux', arch: 'arm64' }), 'qwen4:35b-a3b');
    assert.equal(pc(16, { gpu: 'NVIDIA Jetson', ramGb: 16, unified: true, platform: 'linux', arch: 'arm64' }), 'gemma4:e4b', 'counted at two thirds, not whole');
});

test('first setup: every model reads pictures, a small computer downloads one model, and the screen claims nothing we have not measured (FIRST_SETUP_PLAN step 2)', () => {
    const { MODELS, firstChoices, computerText } = require('../src/firstModel');
    const { modelSupportsVision } = require('../src/litellm');
    // By its name or by the capacity page's catalog; each one's `projector` layer was read in Ollama's registry (2026-12-30).
    const S = require('../src/capacity/scenarios'); const seen = (id) => (S.matchModel(require('../src/capacity/catalog.json'), id) || {}).vision;
    for (const m of MODELS) assert.ok(modelSupportsVision({ id: m.id }) || seen(m.id), `${m.id} reads pictures`);
    // The farm that is not asked keeps its own default and its own reader: the two the table names.
    assert.ok(MODELS.some((m) => m.id === defaultConfig().models[0].id));
    const at = (vramGb, over = {}) => firstChoices({ vramGb, ramGb: 64, platform: 'win32', arch: 'x64', ...over });
    const card12 = at(12);
    assert.deepEqual(card12.memory, { kind: 'card', gb: 12 });
    assert.deepEqual(card12.choices.map((c) => c.id), ['gemma4:12b', 'qwen4:35b-a3b', 'gemma4:26b', 'gemma4:e4b'], 'the pick first, then the others, biggest first');
    assert.equal(card12.choices[0].line, "It reads pictures. It fits in this card's memory. 27 of 28 right on our quality check.");
    assert.equal(card12.choices[2].line, 'Too big for this card: a part of it would run on the processor, and it would answer slowly. 28 of 28 right on our quality check.');
    // Where the panel's Get started offers a stronger one next: the smallest first, and no false word on the others.
    const start = firstChoices({ vramGb: 12, ramGb: 64, platform: 'win32', arch: 'x64' }, { small: true });
    assert.deepEqual(start.choices.map((c) => c.id), ['gemma4:e4b', 'qwen4:35b-a3b', 'gemma4:26b', 'gemma4:12b']);
    assert.match(start.choices[0].line, /^The smallest of the four, to start quickly\. It reads pictures\. 27 of 28 right on our quality check\. This computer can run a stronger one/);
    assert.match(start.choices[2].line, /^Too big for this card/);
    assert.equal(start.choices[3].line, "It fits in this card's memory. 27 of 28 right on our quality check.");
    // The 12B reads the scanned pages itself; the bigger ones bring the farm's reader (config.js preinstall).
    const reader = Object.fromEntries(card12.choices.map((c) => [c.id, c.reader && c.reader.id]));
    assert.deepEqual(reader, { 'gemma4:12b': null, 'gemma4:e4b': null, 'gemma4:26b': 'gemma4:12b', 'qwen4:35b-a3b': 'gemma4:12b' });
    assert.deepEqual(defaultConfig().preinstall.map((m) => m.id), ['gemma4:12b']);
    // A model without a figure says so wherever it is shown, and is never called better or worse for it.
    const all = [at(96), at(24), card12, at(8), at(0), at(0, { platform: 'darwin', arch: 'arm64' })];
    for (const { choices } of all) for (const c of choices) {
        const m = MODELS.find((x) => x.id === c.id);
        assert.ok(c.line.endsWith(m.check == null ? 'We have not measured it yet.' : `${m.check} of 28 right on our quality check.`), c.line);
        assert.ok(!/mistake|better|worse|tokens/.test(c.line), c.line);
    }
    assert.match(at(0).choices[0].line, /^It reads pictures\. The smallest of the four\. With no NVIDIA card found, expect it to run on the processor, slowly\./);
    // The computer in one line: a card, a Mac, none.
    assert.equal(computerText({ gpu: 'NVIDIA GeForce RTX 4070', vramGb: 12, ramGb: 64, platform: 'win32', arch: 'x64' }, { freeGb: 210.7 }),
        'NVIDIA GeForce RTX 4070, 12 GB of graphics memory, 64 GB of memory, 210 GB free on disk.');
    assert.equal(computerText({ gpu: 'Unknown GPU', vramGb: 0, ramGb: 36, platform: 'darwin', arch: 'arm64' }, { cpu: 'Apple M3 Pro', freeGb: 90 }),
        'Apple M3 Pro, 36 GB of memory shared with the graphics (24 GB counted for the model), 90 GB free on disk.');
    assert.equal(computerText({ gpu: 'Unknown GPU', vramGb: 0, ramGb: 16, platform: 'win32', arch: 'x64' }),
        'No NVIDIA card found (the memory of an AMD or Intel card is not read), 16 GB of memory.');
});

// ---- presets (owner, 2026-10-27; src/presets.js, up.js makePresets) ----------------------------------------------------
const PR = require('../src/presets');
const { VLLM_LIBRARY: PR_LIB } = require('../src/config');
const prLib = (downloaded) => PR_LIB.map((e) => ({ id: e.id, label: e.label, catalog: e.catalog, repo: e.repo, sizeGb: e.sizeGb, downloaded: downloaded.includes(e.id) }));
const PR_LC = { available: true, model: 'https://huggingface.co/unsloth/Qwen3.8-27B-GGUF/resolve/main/Qwen3.8-27B-UD-IQ2_S.gguf', id: 'qwen3.8-27b-ud-iq2_s', label: 'Qwen3.8 27B · UD-IQ2_S', sizeGb: 7.8, downloaded: true };
function prBox(gpu, vramGb, vllm = {}, extra = {}) {
    return {
        host: { gpu, vramGb },
        vllm: { supported: true, checked: true, installed: true, current: 'qwen3.6-35b-a3b', library: prLib(['qwen3.6-35b-a3b']), ...vllm },
        llamacpp: { ...PR_LC }, ollama: { model: 'gemma4:12b', installed: true },
        plugins: Object.fromEntries(PR.PLUGINS.map((k) => [k, { installed: true }])), ...extra,
    };
}
const PR_BOX = {
    pro6000: () => prBox('NVIDIA RTX PRO 6000 Blackwell Workstation Edition', 96),
    spark: () => prBox('NVIDIA GB10', 120),
    g24: () => prBox('NVIDIA GeForce RTX 4090', 24, { current: 'gemma-4-12b', library: prLib(['gemma-4-12b']) }),
    g12: () => prBox('NVIDIA GeForce RTX 4070', 12, { installed: false, library: prLib([]) }),
    noVllm: () => prBox('NVIDIA RTX PRO 6000 Blackwell Workstation Edition', 96, { installed: false, library: prLib([]) }),
};
const prShort = (box) => Object.fromEntries(PR.picksFor(box).map((p) => [p.id, `${p.engine} ${p.model} ${p.context} ${p.people}`]));

test('presets: the picks for an RTX PRO 6000 with vLLM — the capacity page\'s own choice per use, Automatic people and memory', () => {
    const box = PR_BOX.pro6000();
    box.vllm.library = prLib(PR_LIB.map((e) => e.id));   // every model of the list on disk: the pick is the rule's, not a download's
    assert.deepEqual(prShort(box), {
        balanced: 'vllm qwen3.6-35b-a3b 131072 auto',      // the shipped vLLM: Qwen3.6 at 128k (CONTEXT_128K_PLAN)
        rag: 'vllm qwen3.6-35b-a3b 65536 auto',            // the most people at 64k among models at 25/28+ on every gate run: Nemotron's 64 against 63 is a tie, the better model wins (at 128k Nemotron would win, and it sees no pictures: 64k stays)
        vibe: 'vllm qwen3.6-35b-a3b 65536 auto',           // the most people at 64k among models proven with the IDE's coding agent
        computer: 'vllm qwen3.6-35b-a3b 32768 auto',       // the most people at 32k among models that see pictures and do tools well
    });
    const picks = Object.fromEntries(PR.picksFor(box).map((p) => [p.id, p]));
    assert.equal(picks.computer.estimate.confidence, 'measured');
    assert.ok(picks.computer.estimate.mid >= 90, 'about 100 people at 32k, measured');
    assert.equal(picks.vibe.memory, 'auto');
    for (const id of PR.IDS) assert.deepEqual(picks[id].needs, [], `${id}: everything on disk`);
    // A model to download first is said, with its size: here Qwen3.6 is not on disk.
    const bare = PR_BOX.pro6000(); bare.vllm.library = prLib([]);
    const ragBare = PR.pickFor('rag', bare);
    assert.deepEqual(ragBare.needs.map((n) => [n.kind, n.id]), [['vllm', 'qwen3.6-35b-a3b']]);
    assert.match(ragBare.needs[0].text, /^Download Qwen3\.6 35B-A3B · NVFP4 \(23 GB\) in the vLLM list first\.$/);
    // Every pick says why, in plain words, from the capacity page's own reason.
    assert.match(picks.rag.reasons[0], /^Qwen3\.6 35B-A3B · NVFP4 on vLLM, for 5 people at once \(the capacity page's "Ask questions about documents \(RAG\)"\): Covers your 5 with \d+ \(\d+–\d+\) at 64k, measured;/);
    // Documents: the rule, its quality floor, the tie, and the measured head count when everyone starts together (48 at
    // 64k on the spike's PRO 6000, RESULTS.md headline table).
    assert.equal(picks.rag.estimate.confidence, 'measured');
    assert.match(picks.rag.reasons[1], /^Picked for the most people at 64k among the models that scored 25\/28 or more on every run of the spike's quality check \(a lead of under 10 % is a tie, which the better model wins\); when everyone asks at the same moment, about 48 \(48–\d+\), measured\.$/);
    assert.ok(!picks.rag.reasons.some((r) => /does not read images/.test(r)), 'Qwen3.6 reads images');
    // The quality check says every run, as the floor reads them, not the best one alone (review 2026-12-05).
    assert.match(picks.balanced.reasons[0], /; 26–28\/28 on the spike's coding and reasoning check\.?$/, picks.balanced.reasons[0]);
    assert.deepEqual(picks.rag.plugins, { websearch: true, ocr: true, tts: false, classify: false, stt: false, bus: false }, 'document reading stays on for scanned pages');
    // A vLLM list whose only model is blind (a fixture: no built-in is since 2026-12-18) gets no vLLM pick: the preset
    // falls to Ollama's default, which sees pictures.
    const blindOnly = PR_BOX.pro6000(); blindOnly.vllm.library = [{ ...prLib(['qwen3.6-35b-a3b'])[0], id: 'blind', catalog: 'nemotron-3.5-lightning-30b-a3b', vision: false }];
    const ragBlind = PR.pickFor('rag', blindOnly);
    assert.equal(ragBlind.model, 'gemma4:12b');
    assert.ok(!ragBlind.reasons.some((r) => /does not read images/.test(r)));
    // LOL Vibe: the model proven with the coding agent, and why not Flint.
    assert.match(picks.vibe.reasons[0], /^Qwen3\.6 35B-A3B · NVFP4 on vLLM, for 10 people at once .*: Covers your 10 with \d+/);
    assert.ok(picks.vibe.estimate.mid >= 48, `about 48–64 coders at 64k: ${picks.vibe.estimate.mid}`);
    assert.match(picks.vibe.reasons[1], /^Picked for the most people among the models proven with the IDE's coding agent: 11\/15 on its five tasks, on vLLM\. Also proven: Gemma 4 26B-A4B \(12\/15 on its five tasks on vLLM 0\.33\.0, 14\/15 on Ollama 0\.33\.0\) and Qwen4-35B-A3B \(43\/45 on its five tasks with LOL Vibe's eight skills, on Ollama 0\.40\.21\)\.$/);
    assert.match(picks.computer.reasons[0], /tool calling, reads images/);
    // Plugins: Vibe gives document reading's memory back; the Computer turns every one on; Balanced = as shipped.
    assert.deepEqual(picks.vibe.plugins, { websearch: true, ocr: false, tts: false, classify: false, stt: false, bus: false });
    assert.deepEqual(picks.computer.plugins, { websearch: true, ocr: true, tts: true, classify: true, stt: true, bus: true });
    assert.deepEqual(picks.balanced.plugins, { websearch: true, ocr: true, tts: false, classify: false, stt: false, bus: false });
});

test('a preset on an Ollama farm makes its pick the default model in place of the old one, and a failed apply puts the catalog back (528475ef; night n° 49: undone, no test failed)', () => {
    const up = fs.readFileSync(path.join(__dirname, '..', 'src', 'commands', 'up.js'), 'utf8');
    const at = up.indexOf('// Ollama: its default model too (Balanced brings a farm to the measured one)');
    assert.ok(at > 0, 'the Ollama branch of the preset apply');
    const branch = up.slice(at, up.indexOf('\n    }\n', at));
    assert.ok(/const moved = pick\.model && \(!def \|\| norm\(def\.id\) !== norm\(pick\.model\)\) \? withDefault\(models, pick\.model\) : null;/.test(branch), 'its pick becomes the default when it is another model');
    assert.ok(/if \(moved\) standbyModels\(moved\);/.test(branch), 'written before the switch starts it');
    assert.ok(/undo: \(\) => \{ s\.undo\(\); if \(moved\) standbyModels\(models\); \}/.test(branch), 'put back as it was on a failure');
    // withDefault itself, read from the source: the old default replaced (Ollama holds one model at a time), its name kept.
    const start = up.indexOf('const withDefault = (models, id) => {');
    const withDefault = new Function('config', 'norm', up.slice(start, up.indexOf('\n    };\n', start) + 7) + '\nreturn withDefault;')(
        { preinstall: [{ id: 'gemma4:26b', vision: true }] }, (s) => String(s).toLowerCase());
    assert.deepEqual(withDefault([{ id: 'gemma4:12b', default: true, alias: 'tutor' }, { id: 'qwen3:0.6b' }], 'gemma4:26b').map((m) => [m.id, !!m.default, m.alias || null]),
        [['qwen3:0.6b', false, null], ['gemma4:26b', true, 'tutor']]);
});

test('presets and the capacity page: a model the farm serves drafting ahead says the estimate does not count it (plans Next 16)', () => {
    const box = PR_BOX.pro6000(); box.vllm.library = prLib(['qwen3.8-27b-nvfp4']).filter((e) => e.id === 'qwen3.8-27b-nvfp4'); box.vllm.current = 'qwen3.8-27b-nvfp4';
    const rag = PR.pickFor('rag', box);
    assert.equal(rag.model, 'qwen3.8-27b-nvfp4');
    assert.ok(rag.reasons.some((r) => /^Qwen3\.8 27B · NVFP4 drafts ahead with its MTP layer: .*about a quarter more memory for each conversation, most of which its recurrent state kept in 16 bits gives back\. The estimate above counts them only where it was measured so \(32k on an RTX PRO 6000\); the seats the farm sets when it starts count both\.$/.test(r)), rag.reasons.join('\n'));
    // Its state at 32 bits (a list an operator saved): drafting's memory is not said to come back (3e8e82b1 reads the
    // flag's value; night n° 49: with only its presence read, no test failed).
    const e32 = { ...box.vllm.library[0] };
    const a32 = [...(e32.args || require('../src/config').VLLM_LIBRARY.find((b) => b.id === e32.id).args)];
    const at = a32.indexOf('--mamba-ssm-cache-dtype');
    assert.ok(at >= 0 && /^b?float16$/.test(a32[at + 1]), 'the built-in keeps its state in 16 bits');
    a32[at + 1] = 'float32'; e32.args = a32;
    const b32 = PR_BOX.pro6000(); b32.vllm.library = [e32]; b32.vllm.current = e32.id;
    const r32 = PR.pickFor('rag', b32).reasons.find((x) => /drafts ahead/.test(x));
    assert.ok(r32 && !/16 bits gives back/.test(r32), `a 32-bit state gives nothing back: ${r32}`);
    // Qwen3.6 does not draft: no such line.
    assert.ok(!PR.pickFor('rag', PR_BOX.pro6000()).reasons.some((r) => /drafts ahead/.test(r)));
    // An operator's own Qwen3.8 folder runs without drafting (vllm.js FAMILY_ARGS): no line either.
    const own = PR_BOX.pro6000(); own.vllm.library = [{ id: 'my-qwen38', label: 'My Qwen3.8', catalog: 'qwen3.8-27b', path: '/m', args: ['--max-model-len', '32768'], downloaded: true }]; own.vllm.current = 'my-qwen38';
    const ownRag = PR.pickFor('rag', own);
    assert.equal(ownRag.model, 'my-qwen38');
    assert.ok(!ownRag.reasons.some((r) => /drafts ahead/.test(r)));
    // The capacity page's row for the model says it too.
    const E = require('../src/capacity/estimator');
    E.init(require('../src/capacity/catalog.json'), require('../src/capacity/measured.json'));
    const r = E.estimate('rtx-pro-6000-ws', 'qwen3.8-27b', { context: 32768 });
    assert.ok(r.notes.some((n) => /drafting ahead with its MTP layer/.test(n)), r.notes.join('\n'));
    assert.ok(!E.estimate('rtx-pro-6000-ws', 'qwen3.6-35b-a3b', { context: 32768 }).notes.some((n) => /drafting ahead/.test(n)));
});

test('presets: the picks for a DGX Spark, a 24 GB and a 12 GB card, and a box without vLLM', () => {
    assert.deepEqual(prShort(PR_BOX.spark()), {
        balanced: 'vllm qwen3.6-35b-a3b 131072 auto', rag: 'vllm qwen3.6-35b-a3b 65536 auto',   // Qwen3.8 serves < 8 at 64k on a Spark; Balanced at 128k serves 4 (vLLM 0.30's label)
        vibe: 'vllm qwen3.6-35b-a3b 65536 auto', computer: 'vllm qwen3.6-35b-a3b 32768 auto',
    });
    const vibeSpark = PR.pickFor('vibe', PR_BOX.spark());
    assert.match(vibeSpark.reasons[0], /not your 10/, 'a Spark serves 8 coders at 64k: said, not hidden');
    // Documents on a Spark: Nemotron ties Qwen3.6 at 64k (8 each, measured), and the stronger model wins the tie.
    const ragSpark = PR.pickFor('rag', { ...PR_BOX.spark(), vllm: { ...PR_BOX.spark().vllm, library: prLib(PR_LIB.map((e) => e.id)) } });
    assert.equal(ragSpark.model, 'qwen3.6-35b-a3b');
    assert.equal(ragSpark.estimate.mid, 8);
    const gguf = PR_LC.model;
    // A GeForce card is a one-person box for the capacity page: Ollama and llama.cpp, even with vLLM set up.
    for (const name of ['g24', 'g12']) {
        // These boxes' Ollama default is gemma4:12b. On 24 GB (a farm set up before 2026-11-10) Balanced brings the shipped
        // model; on 12 GB that is the model the first setup picked for the card, and Balanced keeps it (FIRST_SETUP_PLAN).
        assert.deepEqual(prShort(PR_BOX[name]()), {
            balanced: `ollama ${name === 'g12' ? 'gemma4:12b' : 'gemma4:26b'} auto 2`, rag: 'ollama gemma4:12b auto 2', vibe: `llamacpp ${gguf} auto 1`, computer: 'ollama gemma4:12b auto 2',
        }, name);
        assert.equal(PR.pickFor('balanced', PR_BOX[name]()).reasons.includes('The farm\'s Ollama default is gemma4:12b: Balanced makes gemma4:26b the default, the model the farm ships for documents, pictures and a little code.'), name === 'g24', name);
        // No model proven with the coding agent serves here: LOL Vibe keeps llama.cpp's model, and says so.
        assert.ok(PR.pickFor('vibe', PR_BOX[name]()).reasons.includes('No model proven with the IDE\'s coding agent is available here: so far only Qwen3.6-35B-A3B (11/15 on its five tasks, on vLLM), Gemma 4 26B-A4B (12/15 on its five tasks on vLLM 0.33.0, 14/15 on Ollama 0.33.0) and Qwen4-35B-A3B (43/45 on its five tasks with LOL Vibe\'s eight skills, on Ollama 0.40.21) are.'), name);
    }
    // A computer too small for the shipped model keeps either of the two small ones, the pick or not (chosen by hand on the
    // first screen); a big one that serves the E4B gets the shipped model.
    const bal = (gb, model) => { const b = PR_BOX.g12(); b.host = { ...b.host, vramGb: gb }; b.ollama.model = model; return PR.pickFor('balanced', b).model; };
    assert.deepEqual([bal(10, 'gemma4:12b'), bal(12, 'gemma4:e4b'), bal(24, 'gemma4:e4b'), bal(12, 'qwen3:0.6b')], ['gemma4:12b', 'gemma4:e4b', 'gemma4:26b', 'gemma4:26b']);
    // A proven model as Ollama's default: LOL Vibe serves it there rather than llama.cpp's unproven one.
    const olProven = PR_BOX.g12(); olProven.ollama.model = 'qwen3.6:35b';
    const vibeOl = PR.pickFor('vibe', olProven);
    assert.deepEqual([vibeOl.engine, vibeOl.model, vibeOl.people], ['ollama', 'qwen3.6:35b', 2]);
    assert.equal(vibeOl.reasons[0], 'qwen3.6:35b on Ollama: proven with the IDE\'s coding agent (11/15 on its five tasks, on vLLM).');
    assert.ok(!vibeOl.reasons.some((r) => /No model proven/.test(r)));
    // Qwen4 (QWEN4_RECIPES_PLAN step 2, 2026-12-15): Ollama's tag matches the catalog's entry, so it counts as proven.
    const olQwen4 = PR_BOX.g12(); olQwen4.ollama.model = 'qwen4:35b-a3b';
    const vibeOlQwen4 = PR.pickFor('vibe', olQwen4);
    assert.deepEqual([vibeOlQwen4.engine, vibeOlQwen4.model], ['ollama', 'qwen4:35b-a3b']);
    assert.equal(vibeOlQwen4.reasons[0], 'qwen4:35b-a3b on Ollama: proven with the IDE\'s coding agent (43/45 on its five tasks with LOL Vibe\'s eight skills, on Ollama 0.40.21).');
    assert.ok(!vibeOlQwen4.reasons.some((r) => /No model proven/.test(r)));
    // Gemma 4 26B (owner 2026-11-09): proven on llama.cpp as on vLLM, and on Ollama (14/15, 2026-11-10: ollama#19191 did not
    // touch it). Flint left the list: no longer proven anywhere.
    const lcGemma = PR_BOX.g24(); lcGemma.llamacpp = { ...PR_LC, id: 'gemma-4-26b-a4b-ud-q4_k_xl', label: 'gemma-4-26B-A4B-it-UD-Q4_K_XL', model: 'gemma-4-26B-A4B-it-UD-Q4_K_XL.gguf' };
    const vibeLcGemma = PR.pickFor('vibe', lcGemma);
    assert.deepEqual([vibeLcGemma.engine, vibeLcGemma.reasons[0]], ['llamacpp', 'gemma-4-26B-A4B-it-UD-Q4_K_XL on llama.cpp: proven with the IDE\'s coding agent (12/15 on its five tasks on vLLM 0.33.0, 14/15 on Ollama 0.33.0).']);
    const olGemma = PR_BOX.g12(); olGemma.llamacpp = { available: false }; olGemma.ollama.model = 'gemma4:26b';
    const vibeOlGemma = PR.pickFor('vibe', olGemma);
    assert.equal(vibeOlGemma.engine, 'ollama');
    assert.equal(vibeOlGemma.reasons[0], 'gemma4:26b on Ollama: proven with the IDE\'s coding agent (12/15 on its five tasks on vLLM 0.33.0, 14/15 on Ollama 0.33.0).');
    assert.ok(!vibeOlGemma.reasons.some((r) => /^No model proven|ollama#19191/.test(r)));
    const lcFlint = PR_BOX.g24(); lcFlint.llamacpp = { ...PR_LC, id: 'flint-ud-q4_k_xl', label: 'flint-UD-Q4_K_XL', model: 'flint-UD-Q4_K_XL.gguf' };
    assert.ok(!PR.pickFor('vibe', lcFlint).reasons[0].includes('proven with'), 'Flint is not proven any more');
    assert.ok(PR.pickFor('rag', PR_BOX.g24()).reasons.some((r) => /capacity page does not know this GPU/.test(r)));
    // A card the capacity page knows, but for one person (an RTX 5090, 32 GB): Ollama too, and why.
    const g32 = prBox('NVIDIA GeForce RTX 5090', 32, { current: 'gemma-4-12b', library: prLib(['gemma-4-12b']) });
    assert.equal(PR.pickFor('computer', g32).engine, 'ollama');
    assert.ok(PR.pickFor('computer', g32).reasons.includes('Not vLLM: the capacity page counts this card for one person at a time.'));
    // An RTX PRO 6000 without vLLM: Ollama and llama.cpp, and what vLLM would give, so the operator knows.
    const nv = PR_BOX.noVllm();
    assert.deepEqual(prShort(nv), { balanced: 'ollama gemma4:26b auto 2', rag: 'ollama gemma4:12b auto 2', vibe: `llamacpp ${gguf} auto 1`, computer: 'ollama gemma4:12b auto 2' });
    assert.ok(PR.pickFor('computer', nv).reasons.some((r) => /vLLM is not set up on this computer: with it, this GPU would serve about \d+/.test(r)));
    // … with each preset's own rule (Documents: Nemotron's lead at 64k is a tie, so Qwen3.6).
    assert.ok(PR.pickFor('rag', nv).reasons.some((r) => /would serve about \d+ .*people with Qwen3\.6 35B-A3B/.test(r)));
    assert.ok(PR.pickFor('vibe', nv).reasons.some((r) => /would serve about \d+ .*people with Qwen3\.6 35B-A3B/.test(r)));
    // No llama.cpp here: LOL Vibe stays on Ollama and says why.
    const noLc = PR_BOX.g12(); noLc.llamacpp.available = false;
    assert.equal(PR.pickFor('vibe', noLc).engine, 'ollama');
    // What must be downloaded first: llama.cpp's model, Ollama's default.
    const missing = PR_BOX.g12(); missing.llamacpp.downloaded = false; missing.ollama.installed = false;
    assert.deepEqual(PR.pickFor('vibe', missing).needs.map((n) => n.kind), ['llamacpp']);
    assert.deepEqual(PR.pickFor('rag', missing).needs.map((n) => [n.kind, n.id]), [['ollama', 'gemma4:12b']]);
    // Balanced's model (owner 2026-11-10): downloaded first when this Ollama lacks it, not asked when it has it, and a
    // GPU under the 24 GB it was measured for is told what to expect.
    const old = PR_BOX.g24(); old.ollama.names = ['gemma4:12b'];
    assert.deepEqual(PR.pickFor('balanced', old).needs.map((n) => [n.kind, n.id, n.text]), [['ollama', 'gemma4:26b', 'Download gemma4:26b in the Ollama section first.']]);
    old.ollama.names = ['gemma4:12b', 'gemma4:26b:latest'];
    assert.deepEqual(PR.pickFor('balanced', old).needs, []);
    assert.ok(!PR.pickFor('balanced', old).reasons.some((r) => /This GPU has/.test(r)), '24 GB is the target');
    assert.ok(!PR.pickFor('balanced', PR_BOX.g12()).reasons.some((r) => /This GPU has/.test(r)), 'the first setup\'s own model for 12 GB');
    const big12 = PR_BOX.g12(); big12.ollama.model = 'gemma4:26b';
    assert.ok(PR.pickFor('balanced', big12).reasons.includes('This GPU has 12 GB: gemma4:26b is measured for 24 GB and more, so here its context is smaller and part of it may run on the processor, slowly.'));
    const shipped = PR_BOX.g24(); shipped.ollama.model = 'gemma4:26b';
    assert.ok(!PR.pickFor('balanced', shipped).reasons.some((r) => /The farm's Ollama default is/.test(r)), 'a farm on the shipped model is not told to change');
    // An Ollama default the capacity catalog does not know (review 2026-12-04, qwen3:0.6b on a scratch farm): the
    // farm's own answer says whether it reads pictures, and nothing claims it does when it does not.
    const small = PR_BOX.noVllm(); small.ollama = { model: 'qwen3:0.6b', installed: true, names: ['qwen3:0.6b'], vision: false };
    for (const id of ['rag', 'computer']) {
        const rs = PR.pickFor(id, small).reasons;
        assert.ok(rs.includes('qwen3:0.6b on Ollama: one model for chat.'), `${id}: ${rs.join(' | ')}`);
        assert.ok(rs.includes('qwen3:0.6b does not read images: make a model that does the default in the Ollama section.'), id);
        assert.ok(!rs.some((r) => /qwen3:0\.6b.*pictures/.test(r)), id);
    }
    small.ollama.vision = true;   // Ollama said it takes images
    assert.ok(PR.pickFor('computer', small).reasons.includes('qwen3:0.6b on Ollama: one model for chat and for reading scanned pages and pictures.'));
    // The farm gives the presets its own answer for Ollama's default (up.js presetBox: litellm.js modelSupportsVision).
    const upSrc = fs.readFileSync(path.join(__dirname, '..', 'src', 'commands', 'up.js'), 'utf8');
    assert.ok(/ollama: \{ model: def \? def\.id : null,[^}]*vision: def \? modelSupportsVision\(def\) : null \}/.test(upSrc), 'presetBox passes vision');
    small.ollama.vision = null;   // nobody knows: no claim either way
    assert.ok(PR.pickFor('computer', small).reasons.includes('qwen3:0.6b on Ollama: one model for chat.'));
    assert.ok(!PR.pickFor('computer', small).reasons.some((r) => /does not read images/.test(r)));
    // The catalog's answer still wins for the models it knows (gemma4:12b sees, whatever the box says).
    assert.ok(PR.pickFor('computer', { ...nv, ollama: { ...nv.ollama, vision: false } }).reasons.includes('gemma4:12b on Ollama: one model for chat and for reading scanned pages and pictures.'));
});

test('presets: on a farm that runs Basalt a preset keeps the engine, its model, seats and window, and switches the plugins; its reasons quote what was measured on this GPU (CAPACITY_BASALT_PLAN step 1)', async () => {
    const PRO = 'NVIDIA RTX PRO 6000 Blackwell Workstation Edition';
    const basalt = { alias: 'assistant', label: 'Qwen4-35B-A3B-MXFP8', context: 524288, people: 48 };
    const box = prBox(PRO, 96, {}, { basalt });
    const picks = PR.picksFor(box);
    for (const p of picks) {
        assert.deepEqual([p.engine, p.engineLabel, p.model, p.modelLabel, p.context, p.people, p.memory], ['external', 'Basalt', 'assistant', 'Qwen4-35B-A3B-MXFP8', null, null, null], p.id);
        assert.deepEqual(p.shown, { context: 524288, people: 48 }, 'what the card shows: the farm\'s own window and seats');
        assert.deepEqual(p.needs, []);
        assert.equal(p.estimate, null, 'measured or nothing: never an estimate');
        assert.ok(p.reasons[0].startsWith('Qwen4-35B-A3B-MXFP8 on Basalt stays as it is, 512k each for 48 people at once: one setting serves every preset here'), p.reasons[0]);
        assert.ok(p.reasons[1].startsWith('Measured on this GPU (2026-12-16 to 2026-12-30): a class of 32 starting together passed the class rule through the farm'), p.reasons[1]);
    }
    const by = Object.fromEntries(picks.map((p) => [p.id, p]));
    const on = (p) => PR.PLUGINS.filter((k) => p.plugins[k]);
    assert.deepEqual(on(by.balanced), ['websearch', 'ocr']);
    assert.deepEqual(on(by.rag), ['websearch', 'ocr']);
    assert.deepEqual(on(by.vibe), ['websearch', 'ocr'], 'LOL Vibe keeps document reading on a Basalt farm');
    assert.deepEqual(on(by.computer), PR.PLUGINS);
    assert.ok(by.rag.reasons.some((r) => r.includes('a 492,000-token document is read in 21 s')));
    assert.ok(by.vibe.reasons.some((r) => r.startsWith('Proven with the IDE\'s coding agent (43/45')), 'the proof follows the pack\'s name');
    assert.ok(by.vibe.reasons.some((r) => r.includes('so document reading stays')));
    assert.ok(!/64k/.test(by.vibe.what) && by.vibe.what.includes('on the model and window Basalt serves'), `LOL Vibe's sentence names no window of its own on Basalt: ${by.vibe.what}`);
    assert.ok(by.computer.reasons.some((r) => r.includes('46 of 48 Blender requests')));
    // A DGX Spark has its own row, and says so where a use was not measured there.
    const spark = PR.picksFor(prBox('NVIDIA GB10', 120, {}, { basalt: { alias: 'assistant', label: 'Qwen4-35B-A3B-NVFP4', context: 524288, people: 8 } }));
    assert.ok(spark[0].reasons[1].startsWith('Measured on this GPU (2026-12-19 to 2026-12-21): 16 people passed the class rule through the farm once a session is under way'), spark[0].reasons[1]);
    assert.ok(spark.find((p) => p.id === 'rag').reasons.includes('This use was not measured on this GPU.'));
    // A GPU or a model with no row gets no figure.
    const none = 'Basalt was not measured on this GPU with this model: no figure is given.';
    assert.ok(PR.pickFor('balanced', prBox('NVIDIA GeForce RTX 5090', 32, {}, { basalt })).reasons.includes(none));
    assert.ok(PR.pickFor('balanced', prBox(PRO, 96, {}, { basalt: { ...basalt, label: 'Some-Other-Model-NVFP4' } })).reasons.includes(none));
    // A model of Basalt's library the capacity catalog does not hold has its own row (the panel walked on Nano, 2026-12-21).
    const nano = PR.pickFor('balanced', prBox(PRO, 96, {}, { basalt: { ...basalt, label: 'Mistral-5-Nano-Preview-MXFP4', people: 32, context: 262144 } }));
    assert.ok(nano.reasons[1].startsWith('Measured on this GPU (2026-12-19 to 2026-12-21): '), nano.reasons[1]);
    // The data: every row names a box and a model the capacity page knows, and says something of the people.
    const CAT = require('../src/capacity/catalog.json');
    for (const r of PR.BASALT.rows) {
        assert.ok(CAT.hardware.some((h) => h.id === r.box) && PR.BASALT.models.some((m) => m.id === r.model), `${r.box} ${r.model}: a box the capacity page knows, a model of Basalt's library`);
        assert.ok(r.says && typeof r.says.people === 'string' && r.measured && r.source, r.box);
    }
    // The dry run and Apply: plugins, and no engine control.
    const cur = { engine: 'external', model: 'assistant', context: null, people: null, memory: null, plugins: { websearch: true, ocr: true, tts: false, classify: false, stt: false, bus: false } };
    const rig = presetRig({ engine: 'external', cur, box });
    const dry = await rig.ops.dryRun('computer');
    assert.deepEqual(dry.changes, ['Voice (Kokoro): off → on', 'Classify (Laya): off → on', 'Speech to text: off → on', 'Message bus: off → on']);
    assert.deepEqual([dry.restart, dry.refusal, dry.estimate], ['Nothing restarts.', null, null]);
    const same = await rig.ops.dryRun('vibe');
    assert.deepEqual([same.changes, same.restart], [[], 'Nothing to change: the farm is already set up this way.'], 'LOL Vibe on Basalt is Balanced\'s plugins');
    const a = await rig.ops.apply('computer');
    assert.ok(a.ok && a.started, JSON.stringify(a));
    const j = await rig.done();
    assert.ok(j.ok, j.error);
    assert.deepEqual(rig.calls, [['plugin', 'tts', true], ['plugin', 'classify', true], ['plugin', 'stt', true], ['plugin', 'bus', true], ['record', 'computer']], 'no engine control is touched');
    assert.equal(j.message, 'The Computer preset is applied: Voice (Kokoro) on · Classify (Laya) on · Speech to text on · Message bus on.');
    // The refusal stays for a server the farm does not run.
    const own = PR.pickFor('balanced', PR_BOX.pro6000());
    assert.equal(PR.refusedOnExternal(by.balanced, 'external', true), false, 'Basalt: the pick keeps the engine');
    assert.equal(PR.refusedOnExternal(own, 'external', true), true, 'an operator\'s own server serves');
    assert.equal(PR.refusedOnExternal(own, 'ollama', true), true, 'the file names one while a fallback serves');
    assert.equal(PR.refusedOnExternal(own, 'vllm', false), false);
    // The card's line names Basalt, the farm's window and its seats.
    const html = loadPanel()(adminState({ presets: { status: { id: 'balanced', label: 'Balanced', recorded: false, changed: [] }, gpu: PRO, vllmUnchecked: false,
        presets: [{ id: 'balanced', label: 'Balanced', what: 'The farm as it ships.', engine: 'Basalt', model: 'Qwen4-35B-A3B-MXFP8', context: 524288, people: 48, estimate: null, needs: [] }] } }));
    assert.ok(html.includes('Basalt · Qwen4-35B-A3B-MXFP8 · 512k each · 48 at once'), 'the line a person reads');
});

test('presets: proof is for the model and nothing else — its quantizations, formats and drafters, never a fine-tune (PROVEN_NAMES_PLAN)', () => {
    const SC = require('../src/capacity/scenarios.js');
    const CAT = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'src', 'capacity', 'catalog.json'), 'utf8'));
    for (const [name, model, why] of [
        ['qwen4:35b-a3b', 'qwen4-35b-a3b', 'the model, an Ollama tag'], ['qwen4:35b-a3b-q4_K_M', 'qwen4-35b-a3b', 'an Ollama tag'],
        ['Qwen/Qwen4-35B-A3B-FP8', 'qwen4-35b-a3b', 'a quantization'], ['RedHatAI/Qwen4-35B-A3B-NVFP4', 'qwen4-35b-a3b', 'a quantization'],
        ['nvidia/Qwen4-35B-A3B-NVFP4', 'qwen4-35b-a3b', 'a quantization'], ['RedHatAI/Qwen4-35B-A3B-MXFP4xFP8', 'qwen4-35b-a3b', 'two formats in one word'],
        ['qwen4:35b-a3b-dflash2-nvfp4', 'qwen4-35b-a3b', 'a drafter: what the model writes does not change'],
        ['Qwen4-35B-A3B-MXFP8.basalt', 'qwen4-35b-a3b', 'Basalt\'s pack'], ['hf.co/unsloth/Qwen4-35B-A3B-GGUF:UD-Q4_K_XL', 'qwen4-35b-a3b', 'hf.co, a GGUF quantization'],
        ['Qwen4-35B-A3B-Q8_0.gguf', 'qwen4-35b-a3b', 'Q8_0 leaves a digit'],
        // Unsloth's own Qwen4 GGUF names (huggingface.co/api/models/unsloth/Qwen4-35B-A3B-GGUF, read 2026-12-18).
        ['hf.co/unsloth/Qwen4-35B-A3B-GGUF:UD-IQ4_XS', 'qwen4-35b-a3b', 'IQ4_XS'], ['Qwen4-35B-A3B-UD-IQ4_NL.gguf', 'qwen4-35b-a3b', 'IQ4_NL'],
        ['Qwen4-35B-A3B-F16.gguf', 'qwen4-35b-a3b', 'F16, GGUF\'s full precision'],
        ['Qwen3.6 35B-A3B · NVFP4', 'qwen3.6-35b-a3b', 'vLLM\'s label'], ['qwen3.6:35b', 'qwen3.6-35b-a3b', 'today\'s tests'],
        ['gemma4:26b', 'gemma-4-26b-a4b', 'today\'s tests'], ['gemma-4-26B-A4B-it-UD-Q4_K_XL', 'gemma-4-26b-a4b', 'it, ud, q4_k_xl'],
        ['hf.co/GCSA-AiLab/Qwen4-35B-A3B-Uncensored-GGUF-Q4_K_M', null, 'uncensored'],
        ['Qwen3.6-35B-A3B-abliterated', null, 'abliterated'],
        ['hdbenni/Swift-Qwen4-35B-A3B-Uncensored-Heretic-EXL3-4.08bpw', null, 'swift, uncensored, heretic'],
        ['jan1k/Qwen4-35B-A3B-Uncensored-Balanced-Genesis-NVFP4', null, 'uncensored, balanced, genesis'],
        ['Qwen4-35B-A3B-2512', null, 'a number past one digit: a dated release is another model'],
        ['hf.co/GCSA-AiLab/Qwen4-35B-A3B-Uncensored/', null, 'nothing after the last "/": not the model\'s name'],
        ['Qwen4-35B-A3B-Uncensored-Org/qwen4', null, 'a short name after a publisher that names a fine-tune'],
        ['qwen4:35b', 'qwen4-35b-a3b', 'an Ollama tag inside the catalog\'s name, 8 letters and digits'],
    ]) {
        const proof = PR.provenOf(name);
        assert.equal(!!proof, !!model, `${name}: ${why}`);
        // The capacity estimate keeps the whole match: a fine-tune's size is its base model's.
        if (!model) assert.ok(['qwen4-35b-a3b', 'qwen3.6-35b-a3b'].includes((SC.matchModel(CAT, name) || {}).id), `${name} still sized as its base`);
        else assert.equal(SC.matchModel(CAT, name).id, model, name);
    }
    assert.deepEqual(SC.matchModelWhole(CAT, 'hf.co/GCSA-AiLab/Qwen4-35B-A3B-Uncensored-GGUF-Q4_K_M').rest, ['uncensored', 'gguf', 'q4', 'k', 'm']);
    assert.deepEqual(SC.matchModelWhole(CAT, 'qwen3.6:35b').rest, [], 'the served name inside the catalog\'s');
    // On an Ollama farm serving one, LOL Vibe says nothing of proof and goes to llama.cpp's model, as for any unproven one.
    const ft = PR_BOX.g12(); ft.ollama.model = 'hf.co/GCSA-AiLab/Qwen4-35B-A3B-Uncensored-GGUF-Q4_K_M';
    const vibe = PR.pickFor('vibe', ft);
    assert.equal(vibe.engine, 'llamacpp');
    assert.ok(!vibe.reasons.some((r) => /^hf\.co.*proven with/.test(r)));
});

test('presets: document search is never switched — not a preset plugin, never in a change list, never toggled by Apply', async () => {
    assert.ok(!PR.PLUGINS.includes('embed'));
    for (const p of PR.picksFor(PR_BOX.pro6000())) {
        assert.ok(!('embed' in p.plugins), p.id);
        // The switches a preset never touches are named: "Every plugin on" and "the others off" were untrue of two of them (review 2026-12-30).
        assert.ok(p.reasons.some((r) => /Document search, the SVG tracer and ComfyQ stay as they are/.test(r)), p.id);
        assert.ok(!p.reasons.some((r) => /Every plugin on|the others off/.test(r)), p.id);
    }
    const cur = { engine: 'ollama', model: 'gemma4:12b', context: 'auto', people: 2, memory: null, plugins: { ...Object.fromEntries(PR.PLUGINS.map((k) => [k, true])), embed: false } };
    const list = PR.changesFor(cur, PR.pickFor('vibe', PR_BOX.g12()));
    assert.ok(!list.some((c) => /search/i.test(c.text) && !/Web search/.test(c.text)), JSON.stringify(list));
    for (const id of PR.IDS) {
        const box = PR_BOX.pro6000(); box.vllm.library = prLib(PR_LIB.map((e) => e.id));
        const all = Object.fromEntries(PR.PLUGINS.map((k) => [k, true]));
        const rig = presetRig({ box, cur: { engine: 'ollama', model: 'gemma4:12b', context: 'auto', people: 2, memory: null, plugins: all } });
        await rig.ops.apply(id);
        assert.ok((await rig.done()).ok, id);
        assert.ok(rig.calls.some((c) => c[0] === 'record'), id);
        assert.ok(!rig.calls.some((c) => c[0] === 'plugin' && c[1] === 'embed'), JSON.stringify(rig.calls));
        assert.equal(rig.config.embed.enabled, 'auto', id);
    }
});

test('presets: the dry run lists exactly what changes, what restarts and how long', () => {
    const label = (m) => ({ 'qwen3.6-35b-a3b': 'Qwen3.6 35B-A3B · NVFP4', 'nemotron-3.5-lightning': 'Nemotron 3.5 Lightning 30B-A3B · NVFP4' }[m] || m);
    const shipped = { engine: 'ollama', model: 'gemma4:26b', context: 'auto', people: 2, memory: null, plugins: { websearch: true, ocr: true, tts: false, classify: false, stt: false, bus: false } };
    // Ollama → vLLM: the switch says how long, then what vLLM starts with; Kokoro's first start installs it.
    const box = PR_BOX.pro6000(); box.plugins.tts.installed = false;
    const toComputer = PR.changesFor(shipped, PR.pickFor('computer', box), { label, plugins: box.plugins, ollamaPeople: 2 }).map((c) => c.text);
    assert.deepEqual(toComputer, [
        'Engine: Ollama → vLLM (about 2 minutes during which nobody can chat)',
        'Model: Qwen3.6 35B-A3B · NVFP4', 'Context per person: 32k', 'People at once: Automatic', 'GPU memory for conversations: Automatic',
        'Voice (Kokoro): off → on (a first start installs it: several GB, about 10 minutes)',
        'Classify (Laya): off → on', 'Speech to text: off → on', 'Message bus: off → on',
    ]);
    // vLLM staying vLLM: field by field.
    const running = { engine: 'vllm', model: 'qwen3.6-35b-a3b', context: 65536, people: 48, memory: 60, plugins: { ...shipped.plugins } };
    assert.deepEqual(PR.changesFor({ ...running, model: 'nemotron-3.5-lightning' }, PR.pickFor('rag', PR_BOX.pro6000()), { label }).map((c) => c.text), [
        'Model: Nemotron 3.5 Lightning 30B-A3B · NVFP4 → Qwen3.6 35B-A3B · NVFP4', 'People at once: 48 → Automatic', 'GPU memory for conversations: 60 GB → Automatic',
    ]);
    assert.deepEqual(PR.changesFor(running, PR.pickFor('vibe', PR_BOX.pro6000()), { label }).map((c) => c.text), [
        'People at once: 48 → Automatic', 'GPU memory for conversations: 60 GB → Automatic', 'Document reading (OCR): on → off',
    ]);
    // Ollama's people at once take a farm restart: said.
    const four = { ...shipped, people: 4 };
    assert.deepEqual(PR.changesFor(four, PR.pickFor('balanced', PR_BOX.g24())).map((c) => c.text), ['People at once: 4 → 2 (applies when the farm restarts)']);
    // Nothing to change: an empty list.
    assert.deepEqual(PR.changesFor(shipped, PR.pickFor('balanced', PR_BOX.g24())), []);
    // A farm still on the old default: Balanced changes its model (owner 2026-11-10).
    assert.deepEqual(PR.changesFor({ ...shipped, model: 'gemma4:12b' }, PR.pickFor('balanced', PR_BOX.g24())).map((c) => c.text), ['Model: gemma4:12b → gemma4:26b']);
});

test('presets: a setting changed by hand after Apply marks the preset changed, and says what', () => {
    const picks = PR.picksFor(PR_BOX.pro6000());
    const vibe = picks.find((p) => p.id === 'vibe');
    const stored = { id: 'vibe', applied: PR.pickSettings(vibe) };
    const asApplied = PR.pickSettings(vibe);
    assert.deepEqual(PR.statusOf(stored, asApplied, picks).changed, [], 'as applied');
    assert.equal(PR.statusOf(stored, asApplied, picks).label, 'LOL Vibe');
    const byHand = { ...asApplied, context: 32768, plugins: { ...asApplied.plugins, bus: true } };
    assert.deepEqual(PR.statusOf(stored, byHand, picks).changed, ['Context per person: 64k → 32k', 'Message bus: off → on']);
    // A farm that never applied one: Balanced, unchanged while its settings are Balanced's picks.
    const bal = picks.find((p) => p.id === 'balanced');
    const none = PR.statusOf(null, PR.pickSettings(bal), picks);
    assert.equal(none.id, 'balanced'); assert.equal(none.recorded, false); assert.deepEqual(none.changed, []);
    assert.deepEqual(PR.statusOf(null, { ...PR.pickSettings(bal), engine: 'ollama', model: 'gemma4:12b' }, picks).changed, ['Engine: vLLM → Ollama']);
    // The file's settings: what the engine flags say, never a fallback's memory.
    const c = defaultConfig();
    assert.deepEqual(PR.settingsOf(c), { engine: 'ollama', model: 'gemma4:26b', context: 'auto', people: 2, memory: null, plugins: { websearch: true, ocr: true, tts: false, classify: false, stt: false, bus: false } });
    c.vllm.enabled = true;
    assert.deepEqual([PR.settingsOf(c).engine, PR.settingsOf(c).context, PR.settingsOf(c).people, PR.settingsOf(c).memory], ['vllm', 131072, 'auto', 'auto']);
});

test('presets: Balanced brings a vLLM farm set to 64k to 128k, and says so; the file then holds 128k (CONTEXT_128K_PLAN)', async () => {
    const pick = PR.pickFor('balanced', PR_BOX.pro6000());
    assert.deepEqual([pick.engine, pick.model, pick.context, pick.estimate.mid], ['vllm', 'qwen3.6-35b-a3b', 131072, 24]);
    assert.match(pick.reasons[0], /: Serves 24 \(24–27\) at 128k, measured: not your 30/, 'the class card\'s 30 is not hidden');
    const cur = { engine: 'vllm', model: 'qwen3.6-35b-a3b', context: 65536, people: 'auto', memory: 'auto', plugins: { websearch: true, ocr: true, tts: false, classify: false, stt: false, bus: false } };
    assert.deepEqual(PR.changesFor(cur, pick).map((x) => x.text), ['Context per person: 64k → 128k']);
    const rig = presetRig({ engine: 'vllm', cur });
    await rig.ops.apply('balanced');
    assert.ok((await rig.done()).ok);
    const sent = rig.calls.find((x) => x[0] === 'apply');
    assert.equal(sent && sent[1].context, 131072, JSON.stringify(rig.calls));
    // The farm's Apply with that body: a file that names 64k gets 128k written (vllm.js applyChange → persist).
    const c = defaultConfig(); Object.assign(c.vllm, { enabled: true, contextLength: 65536 });
    assert.deepEqual(V.applyChange(c, { context: 131072 }, { st: null }).patch, { contextLength: 131072 });
    // A file that does not name it is already at 128k: nothing to write.
    assert.deepEqual(V.applyChange(defaultConfig(), { context: 131072 }, { st: null }).patch, {});
});

// makePresets with the farm's controls as stubs: what Apply calls, in which order, inside one job.
function presetRig({ engine = 'ollama', cur = null, box = PR_BOX.pro6000(), failSwitch = false, needs = false } = {}) {
    const calls = []; const config = defaultConfig();
    if (engine === 'vllm') config.vllm.enabled = true;
    const jobs = makeJobs({ logger: quietLog });
    if (needs) box.vllm.library = prLib([]);
    const curNow = cur || PR.settingsOf(config);
    const ops = upMod.makePresets({
        config, jobs,
        gather: async () => box,
        now: () => ({ cur: curNow, ollamaPeople: 2 }), label: (m) => m, engineNow: () => (engine === 'external' ? 'external' : config.vllm.enabled ? 'vllm' : 'ollama'),
        refusal: () => null,
        setBackend: async (e, inJob) => { calls.push(['switch', e, typeof inJob === 'function', ['ocr', 'stt'].map((k) => config[k].enabled)]); return failSwitch ? { ok: false, error: 'It did not start.' } : { ok: true, message: 'ok' }; },
        applyFarmSettings: async (body, inJob) => { calls.push(['apply', body, typeof inJob === 'function']); return { ok: true, message: 'Applied.' }; },
        vllmDryRun: (body) => { calls.push(['dry', body]); return { ok: true, dryRun: true, restart: !!body.forceRestart, changes: [] }; },
        setPlugin: async (id, on) => { calls.push(['plugin', id, on]); config[id].enabled = on; return { ok: true }; },
        prepareEngine: (pick) => { calls.push(['prepare', pick.engine, pick.model, pick.context]); return { ok: true, undo: () => calls.push(['undo']) }; },
        setOllamaModel: async (id, inJob) => { calls.push(['ollamaModel', id, typeof inJob === 'function']); return { ok: true, said: `${id} is the default` }; },
        writeFlags: (e) => calls.push(['flags', e]),
        record: (rec) => { calls.push(['record', rec.id]); return null; },
    });
    const done = async () => { for (let i = 0; i < 200 && jobs.busy(); i++) await new Promise((r) => setTimeout(r, 5)); return jobs.jobView(); };
    return { ops, calls, config, jobs, done };
}

test('presets: Balanced on an Ollama farm still on the old default makes the shipped model the default, inside the job (2026-11-10)', async () => {
    const box = PR_BOX.g24(); box.ollama.names = ['gemma4:12b', 'gemma4:26b'];
    const rig = presetRig({ box, cur: { engine: 'ollama', model: 'gemma4:12b', context: 'auto', people: 2, memory: null, plugins: { websearch: true, ocr: true, tts: false, classify: false, stt: false, bus: false } } });
    const dry = await rig.ops.dryRun('balanced');
    assert.deepEqual(dry.changes, ['Model: gemma4:12b → gemma4:26b']);
    assert.equal(dry.restart, 'about a minute: Ollama loads the model to measure the context it holds.', 'a new model loads: said');
    await rig.ops.apply('balanced');
    const j = await rig.done();
    assert.ok(j.ok, j.error);
    assert.deepEqual(rig.calls, [['ollamaModel', 'gemma4:26b', true], ['apply', { context: 'auto', slots: 2 }, true], ['record', 'balanced']]);
    assert.match(j.message, /^The Balanced preset is applied: gemma4:26b is the default · Applied\.$/);
    // Not downloaded yet: Apply refuses and says what to download.
    const n = presetRig({ box: { ...PR_BOX.g24(), ollama: { model: 'gemma4:12b', installed: true, names: ['gemma4:12b'] } } });
    const r = await n.ops.apply('balanced');
    assert.equal(r.ok, false);
    assert.match(r.error, /^First: Download gemma4:26b in the Ollama section first\.$/);
});

test('presets: Apply goes through the farm\'s own controls in one job — plugins off, the engine with its settings, plugins on, recorded', async () => {
    // Balanced Ollama farm → Computer on a PRO 6000 with vLLM.
    const rig = presetRig();
    const r = await rig.ops.apply('computer');
    assert.ok(r.ok && r.started && r.job.label === 'Applying the Computer preset', JSON.stringify(r));
    const j = await rig.done();
    assert.ok(j.ok, j.error);
    assert.deepEqual(rig.calls, [
        ['prepare', 'vllm', 'qwen3.6-35b-a3b', 32768],                       // vLLM's settings written first …
        ['switch', 'vllm', true, [true, true]],                              // … so the switch starts it with them, inside this job; speech to text counted on
        ['plugin', 'tts', true], ['plugin', 'classify', true], ['plugin', 'stt', true], ['plugin', 'bus', true],
        ['record', 'computer'],
    ]);
    assert.match(j.message, /^The Computer preset is applied: vLLM serves · Voice \(Kokoro\) on · Classify \(Laya\) on · Speech to text on · Message bus on\.$/);
    // vLLM staying vLLM, document reading turned off: the one Apply, with vLLM restarted so its memory follows.
    const cur = { engine: 'vllm', model: 'qwen3.6-35b-a3b', context: 65536, people: 'auto', memory: 'auto', plugins: { websearch: true, ocr: true, tts: false, classify: false, stt: false, bus: false } };
    const box = PR_BOX.pro6000(); box.vllm.library = prLib(['qwen3.6-35b-a3b', 'nemotron-3.5-lightning']);
    const v = presetRig({ engine: 'vllm', cur, box });
    const dry = await v.ops.dryRun('vibe');
    assert.ok(dry.ok && dry.dryRun);
    assert.equal(dry.restart, 'vLLM restarts once: about 2 minutes during which nobody can chat.');
    assert.deepEqual(dry.changes, ['Document reading (OCR): on → off'], 'the same model and context: only the plugin, and the restart its memory needs');
    await v.ops.apply('vibe');
    await v.done();
    assert.deepEqual(v.calls.filter((c) => c[0] !== 'dry'), [
        ['plugin', 'ocr', false],
        ['apply', { model: 'qwen3.6-35b-a3b', context: 65536, slots: 'auto', kvCacheGib: 'auto', forceRestart: true }, true],
        ['record', 'vibe'],
    ]);
});

test('presets: a switch that fails puts its settings back and records nothing; a model to download first is offered, never waited for', async () => {
    const rig = presetRig({ failSwitch: true });
    await rig.ops.apply('computer');
    const j = await rig.done();
    assert.equal(j.ok, false);
    assert.match(j.error, /^It did not start\./);
    assert.ok(rig.calls.some((c) => c[0] === 'undo'), 'the prepared settings go back');
    assert.ok(!rig.calls.some((c) => c[0] === 'record' || (c[0] === 'plugin' && c[2] === true)), JSON.stringify(rig.calls));
    for (const k of ['tts', 'classify', 'stt', 'bus']) assert.equal(rig.config[k].enabled, false, `${k} back off in memory`);
    // Nothing downloaded: refused before any job, with what to download and where.
    const n = presetRig({ needs: true });
    const r = await n.ops.apply('rag');
    assert.equal(r.ok, false);
    assert.match(r.error, /^First: Download Qwen3\.6 35B-A3B · NVFP4 \(23 GB\) in the vLLM list first\.$/);
    assert.deepEqual(r.needs.map((x) => x.kind), ['vllm']);
    assert.equal(n.jobs.jobView(), null, 'no job');
    const d = await n.ops.dryRun('rag');
    assert.deepEqual(d.needs.map((x) => x.id), ['qwen3.6-35b-a3b']);
    // vLLM staying vLLM with a model still to download: its own dry run would refuse it, the restart is still said.
    const cur = { engine: 'vllm', model: 'nemotron-3.5-lightning', context: 65536, people: 'auto', memory: 'auto', plugins: { websearch: true, ocr: false, tts: false, classify: false, stt: false, bus: false } };
    const vn = presetRig({ engine: 'vllm', cur, needs: true });
    const vd = await vn.ops.dryRun('rag');
    assert.equal(vd.restart, 'vLLM restarts once: about 2 minutes during which nobody can chat.');
    assert.ok(!vn.calls.some((c) => c[0] === 'dry'), 'its own dry run is not asked');
    // An unknown preset.
    assert.equal((await n.ops.apply('nope')).ok, false);
});

test('panel: the Presets card — at the top, the one in use marked (a change by hand said), each pick on a line, Review shows the dry run, Apply waits for a download', async () => {
    const bare = PR_BOX.pro6000(); bare.vllm.library = prLib([]);   // Qwen3.6 not on disk yet: each pick says to download it
    const picks = PR.picksFor(bare).map((p) => ({ id: p.id, label: p.label, what: p.what, engine: p.engine, model: p.modelLabel, context: p.context, people: p.people, estimate: p.estimate, needs: p.needs.map((n) => n.text) }));
    const presets = { status: { id: 'vibe', label: 'LOL Vibe', recorded: true, changed: ['Context per person: 64k → 32k'] }, gpu: 'NVIDIA RTX PRO 6000 Blackwell Workstation Edition', vllmUnchecked: false, presets: picks };
    const state = adminState({ presets });
    const render = loadPanel();
    const html = render(state);
    assert.ok(html.indexOf('id="presets"') > -1 && html.indexOf('id="presets"') < html.indexOf('<h2>Serving</h2>'), 'at the top, above Serving');
    const card = html.slice(html.indexOf('<div class="card" id="presets">'), html.indexOf('<h2>Serving</h2>'));
    assert.ok(card.includes('Set up as <b>LOL Vibe</b>, changed by hand since: Context per person: 64k → 32k.'), card);
    for (const p of picks) assert.ok(card.includes(`data-preview="${p.id}"`), p.id);
    assert.equal((card.match(/in use · changed/g) || []).length, 1, 'one preset in use');
    assert.ok(card.includes('vLLM · Qwen3.6 35B-A3B · NVFP4 · 32k each · people at once Automatic (about 104, measured)'), 'the Computer\'s pick on one line');
    assert.ok(card.includes('<div class="needline">Download Qwen3.6 35B-A3B · NVFP4 (23 GB) in the vLLM list first.</div>'));
    assert.ok(!render(adminState()).includes('id="presets"'), 'a farm before presets: no card');
    // Never applied, settings of its own: nothing marked.
    const own = render(adminState({ presets: { ...presets, status: { id: 'balanced', label: 'Balanced', recorded: false, changed: ['Engine: vLLM → Ollama'] } } }));
    assert.ok(own.includes('No preset applied yet: the farm runs with settings of its own.') && !/class="badge (on|star)">in use/.test(own));
    // Review…: the dry run, drawn under its row, with Apply.
    const dry = { ok: true, dryRun: true, id: 'computer', label: 'Computer', reasons: ['Qwen3.6 on vLLM: why.'], changes: ['Speech to text: off → on'], restart: 'Nothing restarts.', needs: [], refusal: null };
    const calls = [];
    const fetchFn = async (url, o) => { calls.push([url, o && o.body ? JSON.parse(o.body) : null]); return { status: 200, json: async () => (url === '/lol/admin/state' ? state : dry) }; };
    const p = loadPanel({ fetch: fetchFn });
    p(state);
    await p.presetAsk('computer');
    const after = p.el('#app').innerHTML;
    assert.deepEqual(calls[0], ['/lol/admin/preset', { id: 'computer', dryRun: true }]);
    for (const needle of ['<h2>Why these</h2>', '<li>Qwen3.6 on vLLM: why.</li>', '<h2>What Apply changes</h2>', '<li>Speech to text: off → on</li>', '<b>Restarts:</b> Nothing restarts.', 'data-papply="computer"', 'aria-expanded="true"']) assert.ok(after.includes(needle), needle);
    assert.ok(!/data-papply="computer" disabled/.test(after), 'Apply offered');
    // A model to download first: offered, Apply waits.
    const p2 = loadPanel({ fetch: async (url) => ({ status: 200, json: async () => (url === '/lol/admin/state' ? state : { ...dry, needs: [{ kind: 'vllm', id: 'qwen3.6-35b-a3b', text: 'Download Qwen3.6 35B-A3B · NVFP4 (23 GB) in the vLLM list first.' }] }) }) });
    p2(state);
    await p2.presetAsk('vibe');
    const blocked = p2.el('#app').innerHTML;
    assert.ok(blocked.includes('data-pneed="0"') && /data-papply="vibe" disabled/.test(blocked) && blocked.includes('Apply waits for what is above.'));
});

test('snapshot: backend.replyTokens — the farm\'s reply limit, for the coding agent on a model it has no profile of (owner 2026-10-27)', () => {
    const c = defaultConfig();
    assert.equal(backendInfo(c, {}).replyTokens, 32768, 'Ollama');
    c.llamacpp.enabled = true;
    assert.equal(backendInfo(c, {}).replyTokens, 32768, 'llama.cpp');
    c.llamacpp.enabled = false; c.vllm.enabled = true;
    assert.equal(backendInfo(c, {}).replyTokens, 32768, 'vLLM');
    c.proxy.maxReplyTokens = null;
    assert.equal(backendInfo(c, {}).replyTokens, null, 'no limit');
    c.external.enabled = true;
    assert.ok(!('replyTokens' in backendInfo(c, {})), 'an external server keeps its own: not said');
});

test('presets: the config keeps the preset (its ids are presets.js\'s), the plugin switches persist, and the panel says so', () => {
    const ok = ConfigSchema.safeParse({ preset: { id: 'vibe', applied: { engine: 'vllm', model: 'x', context: 65536, people: 'auto', memory: 'auto', plugins: { ocr: false } } } });
    assert.ok(ok.success, JSON.stringify(ok.error && ok.error.issues));
    assert.equal(ConfigSchema.safeParse({ preset: { id: 'other' } }).success, false);
    for (const id of PR.IDS) assert.ok(ConfigSchema.safeParse({ preset: { id } }).success, id);
    assert.equal(defaultConfig().preset, null);
    const up = fs.readFileSync(path.join(__dirname, '..', 'src', 'commands', 'up.js'), 'utf8');
    const setPlugin = up.slice(up.indexOf('    async function setPlugin(id, on, progress = null) {'), up.indexOf('    // Recommend (or un-recommend) a CLIENT-side plugin'));
    assert.ok(setPlugin.length > 200, 'up.js moved: update the setPlugin anchor (PLUGIN_PROGRESS added its progress)');
    assert.ok(/const warn = persist\(svc\.configKey, \{ enabled: on \}\);/.test(setPlugin), 'a plugin switch is written to the file');
    assert.ok(setPlugin.indexOf('persist(svc.configKey, { enabled: on })') > setPlugin.indexOf('if (!svc.up) {'), 'only once the change took');
    const panel = fs.readFileSync(path.join(__dirname, '..', 'src', 'admin', 'index.html'), 'utf8');
    assert.ok(!/plugin toggles and the Blender recommendation \(this session only\)/.test(panel), 'the panel no longer says plugins are this session only');
    assert.ok(panel.includes('except the Blender recommendation (this session only)'));
});

// ---- Strata (docs/plans/STRATA_ENGINE_PLAN.md, approved by the owner 2026-12-30): the farm's own Strata, for a few people ----
const strataBlock = (over = {}, root = 'C:/lol/strata', port = 8782) => ConfigSchema.parse({ external: { enabled: true, contextLength: 32768, parallel: 2, vision: true, strata: { root, port }, ...over } });
const homePc = { gpu: 'NVIDIA GeForce RTX 4070', computeCap: '8.9', driver: '591.44', vramGb: 12, ramGb: 63, unified: false };

test('Strata: pinned files, each with its size and sum, never "latest"; offered only where it was tried, else the sentence that says why', () => {
    const s = require('../src/strata');
    for (const a of [s.CONTROL, ...s.LIBRARY.flatMap((m) => [m.engine, ...m.files])]) {
        assert.ok(/^[0-9a-f]{64}$/.test(a.sha256) && a.bytes > 0, a.file);
        if (a.url) assert.ok(a.url.startsWith('https://github.com/Niko1221/Strata/releases/download/v') && a.url.endsWith(`/${a.file}`) && !/latest/.test(a.url), a.url);
        else assert.ok(/^[0-9a-f]{40}$/.test(a.rev) && require('../src/basaltSetup').packUrl(a).includes(`/${a.repo}/resolve/${a.rev}/${a.file}`), a.file);
    }
    assert.deepEqual(s.LIBRARY.map((m) => Math.round(s.missingBytes(path.join(os.tmpdir(), 'lol-no-strata'), m) / 1e9)), [36, 40, 15], 'the sizes the panel and the docs say');
    const why = (over, platform = 'win32', arch = 'x64') => s.whyNot({ ...homePc, ...over }, platform, arch);
    assert.equal(why({}), null);
    assert.equal(why({ vramGb: 8, ramGb: 63 }), null, 'an 8 GB card in a 64 GB computer, which reads 63 or 64');
    assert.equal(why({ driver: null, computeCap: null }), null, 'not told: Strata itself says it at the start');
    assert.ok(/on Windows only/.test(why({}, 'linux')) && /on Windows only/.test(why({}, 'win32', 'arm64')));
    assert.ok(/needs an NVIDIA graphics card, and none was found/.test(why({ gpu: null })) && /none was found/.test(why({ gpu: 'Unknown GPU' })) && /none was found/.test(s.whyNot(null, 'win32', 'x64')));
    assert.ok(/8 GB or more: this computer's NVIDIA GeForce RTX 4070 has 6 GB/.test(why({ vramGb: 6 })));
    assert.ok(/needs an RTX card/.test(why({ computeCap: '6.1' })), 'a GTX 1080: Pascal');
    assert.ok(/64 GB of memory: .* this one has 32 GB/.test(why({ ramGb: 32 })));
    assert.ok(/driver 580\.65 or newer: this computer has 572\.16/.test(why({ driver: '572.16' })));
    assert.deepEqual([s.atLeast('580.65', '580.65'), s.atLeast('580.7', '580.65'), s.atLeast('610', '580.65'), s.atLeast('12.0', 7.5)], [true, false, true, true]);
    assert.deepEqual([s.seatsFor({ vramGb: 12 }), s.seatsFor({ vramGb: 24 }), s.seatsFor({ vramGb: 96 })], [2, 4, 4], 'places at the start');
    assert.deepEqual([s.maxSeatsFor({ vramGb: 8 }), s.maxSeatsFor({ vramGb: 10 }), s.maxSeatsFor({ vramGb: 12 }), s.maxSeatsFor({ vramGb: 96 })], [4, 4, 8, 8], 'eight people do not fit on a card of 8 or 10 GB');
    // The two others: Nano as much memory as Qwen4, and four people at most, whatever the card; Glimmer a computer with 32 GB.
    const [qwen, nano, glimmer] = s.LIBRARY;
    assert.deepEqual(s.LIBRARY.map((m) => m.id), ['qwen4-35b-a3b', 'mistral-5-nano', 'muse-glimmer-1.5-30b'], 'Basalt\'s names for them');
    assert.deepEqual(s.LIBRARY.map((m) => m.label), ['Qwen4 35B-A3B · Strata', 'Mistral 5 Nano · Strata', 'Muse Glimmer 1.5 30B · Strata']);
    const small = (m) => s.whyNot({ ...homePc, ramGb: 31 }, 'win32', 'x64', m);
    assert.ok(/^Qwen4 35B-A3B needs a computer with 64 GB/.test(small(qwen)) && /^Mistral 5 Nano needs a computer with 64 GB/.test(small(nano)), small(nano));
    assert.equal(small(glimmer), null);
    assert.match(s.whyNot({ ...homePc, ramGb: 16 }, 'win32', 'x64', glimmer), /^Muse Glimmer 1\.5 30B needs a computer with 32 GB/);
    assert.deepEqual([8, 12, 96].map((vramGb) => s.maxSeatsFor({ vramGb }, nano)), [4, 4, 4]);
    assert.deepEqual([8, 12, 96].map((vramGb) => s.maxSeatsFor({ vramGb }, glimmer)), [4, 8, 8]);
});

test('Strata: its command and its environment. This computer only, no window opened, nothing downloaded; none of the farm\'s variables, everything it writes in the farm\'s folder, the way out closed', () => {
    const s = require('../src/strata');
    const root = path.join('C:', 'lol', 'strata');
    const a = s.launchArgs(strataBlock({ parallel: 3, vision: false }, root).external, { reserveMib: 1536.4 });
    const val = (n) => a[a.indexOf(n) + 1];
    assert.deepEqual([val('--parallel'), val('--context'), val('--vision'), val('--access'), val('--port'), val('--vram-reserve-mib')], ['3', '32768', 'off', 'local', '8782', '1536']);
    assert.equal(val('--model-path'), path.join(root, 'models', 'Qwen4-35B-A3B-Balanced.strata'));
    // Qwen4's command, word for word what a farm of before the three sent: a farm that has it is left alone.
    assert.deepEqual(a, [path.join(root, 'app', 'strata.py'), 'launch', '--model-path', path.join(root, 'models', 'Qwen4-35B-A3B-Balanced.strata'), '--data-dir', path.join(root, 'data'), '--no-tui', '--yes', '--restart',
        '--parallel', '3', '--context', '32768', '--vision', 'off', '--ple', 'q4', '--drafting', 'mtp', '--tune', 'skip', '--access', 'local', '--no-api-key', '--port', '8782', '--vram-reserve-mib', '1536',
        '--set', `session-min-free-mib=${2 ** 30}`, '--set', 'prefill=auto']);
    assert.ok(a.includes('--no-tui') && a.includes('--yes') && a.includes('--restart'));
    assert.ok(!s.launchArgs(strataBlock().external).includes('--vram-reserve-mib'), 'nothing to keep free: not said');
    // No conversation on the disk (from 0.2.47 on, Strata gives its engine a folder for them): a petabyte must stay free first, inside what its engine reads (an int64 of bytes).
    assert.match(val('--set'), /^session-min-free-mib=\d+$/);
    const mib = Number(val('--set').split('=')[1]); assert.ok(mib * 2 ** 20 >= 2 ** 50 && mib * 2 ** 20 < 2 ** 63, String(mib));
    assert.equal(a[a.indexOf('prefill=auto') - 1], '--set', 'the engine chooses how much it reads at once: fixed since 0.2.48, eight people waited three times longer');
    assert.deepEqual(['strata serve: conversation cache: no SSD tier: the disk is full', 'strata serve: conversation cache: SSD tier in C:\\x\\1, up to 32768 MiB', 'no SSD tier', ''].map((l) => s.diskTier(l)), ['off', 'on', null, null]);
    // The two others: none of Qwen4's own switches, a name of their own for what Strata saves of a start (the same build: it would stop the second), and how each is told to keep no conversation.
    const [, nano, glimmer] = s.LIBRARY;
    const other = (m, over = {}) => s.launchArgs({ ...strataBlock({ parallel: 8, ...over }, root).external, strata: { root, port: 8782, model: m.id } }, { reserveMib: 1536, reader: 'cpu' });
    for (const m of [nano, glimmer]) {
        const x = other(m); const v = (n) => x[x.indexOf(n) + 1];
        assert.ok(!x.includes('--ple') && !x.includes('--drafting') && !x.some((y) => /^(session-min-free-mib|prefill)=/.test(y)), x.join(' '));
        assert.deepEqual([v('--mtp'), v('--save-preset'), v('--vision'), v('--access')], ['off', m.id, 'cpu', 'local'], m.id);
        assert.equal(v('--model-path'), path.join(root, 'models', m.id, m.files[0].file), 'in a folder of its own');
    }
    assert.deepEqual([nano, glimmer].map((m) => other(m)[other(m).indexOf('--parallel') + 1]), ['4', '8'], 'Nano\'s engine refuses five');
    assert.deepEqual([other(nano).includes('--vram-reserve-mib'), other(glimmer).includes('--vram-reserve-mib'), other(glimmer).includes('kv-spill-dir=0')], [true, true, true], 'the same switch for the three: told its part of the card by GLIMMER_VRAM_GIB, Glimmer took 16 GB of a card held to 12 (2027-01-02)');
    const says = (m, ...lines) => lines.map((l) => s.diskTier(l, m));
    assert.deepEqual(says(nano, '[ncx] READY: trunk 2.50 GiB', '[ncx] E12 DSA cold-KV SSD spill ON (auto)\n[ncx] READY: trunk', '[ncx] FULL+long-ctx: full 4096 cells in pinned RAM+SSD, kv=q8_0\n[ncx] READY: trunk', '[ncx] experts: SSD tier', 'strata serve: conversation cache: no SSD tier'), ['off', 'on', 'on', null, null]);
    assert.deepEqual(says(glimmer, '[glimmer] ready: arch=A kv_global=q8_0(res=13/13,host_mib=0.0,hm=0,ssd_tier2_mib=0.0,spill=0) kv_swa', '[glimmer] ready: arch=A kv_global=q8_0(res=2/13,host_mib=9.0,hm=0,ssd_tier2_mib=64.0,spill=1) kv_swa', '[glimmer] image disk cache: 0 picture(s)\n[glimmer] ready: a(b,spill=0)', '[glimmer] load'), ['off', 'on', 'on', null]);
    const plan = (vision, parallel, gb, plugins) => { const p = s.cardPlan({ vision, parallel }, gb, plugins); return [p.reader, p.reserveMib]; };
    assert.deepEqual([plan(true, 2, 8), plan(true, 8, 12), plan(false, 1, 12), plan(true, 4, 24), plan(true, 4, 96, 2)], [['cpu', 1280], ['cpu', 2240], ['off', 1280], ['gpu', 3200], ['gpu', 5248]], 'its engine takes more for each person, and does not count its own picture reader nor the plugins: the farm keeps their room');
    assert.deepEqual([12, 24].map((gb) => s.cardPlan({ vision: true, parallel: 4, strata: { model: glimmer.id } }, gb).reserveMib), [1600, 5300], 'Glimmer\'s reader of pictures keeps 3.6 GB of the card once it has read one, where the others take 1.5');
    assert.equal(s.launchArgs(strataBlock().external, { reader: 'cpu' })[s.launchArgs(strataBlock().external).indexOf('--vision') + 1], 'cpu', 'a small card is kept for the model: pictures are read by the processor');
    assert.match(fs.readFileSync(path.join(__dirname, '..', 'src', 'commands', 'up.js'), 'utf8'), /strataMod\.start\(ex, \{ \.\.\.strataMod\.cardPlan\(ex, hw\.vramGb, plugins\)/);
    const env = s.strataEnv(root, { Path: 'C:/Windows', SystemRoot: 'C:/Windows', STRATA_DEBUG: '1', strata_api_monitor: '1', NCX_KV_SSD_SPILL_CAP_MIB: '64', GLIMMER_PROFILE: '1', PYTHONPATH: 'x', HF_TOKEN: 'secret', Temp: 'C:/Users/x/Temp', https_proxy: 'http://proxy:3128', LocalAppData: 'C:/Users/x' });
    assert.ok(!Object.keys(env).some((k) => /^(STRATA_DEBUG|strata_api_monitor|NCX_KV_SSD_SPILL_CAP_MIB|GLIMMER_PROFILE|PYTHONPATH|HF_TOKEN|Temp|https_proxy|LocalAppData)$/.test(k)), Object.keys(env).join(' '));
    assert.equal(env.Path, 'C:/Windows', 'the rest of the environment as it is');
    for (const k of ['STRATA_HOME', 'LOCALAPPDATA', 'APPDATA', 'TEMP', 'TMP']) assert.ok(env[k].startsWith(root), k);
    assert.deepEqual([env.STRATA_UPDATE_CHECK, env.STRATA_NO_AUTO_UPDATE], ['0', '1'], 'its updater is off');
    assert.equal(env.NCX_KV_SSD_SPILL, '0', 'Nano\'s engine writes no conversation on the disk');
    for (const k of ['HTTP_PROXY', 'HTTPS_PROXY', 'ALL_PROXY']) assert.equal(env[k], 'http://127.0.0.1:9', k);
    assert.equal(env.NO_PROXY, '127.0.0.1,localhost');
    // The Farm app's own folder has a space, which Strata cannot use for its temporary pictures (its issue 480).
    assert.equal(s.tmpOf('C:/Program Files/LlmOnLan Farm/.strata', { ProgramData: 'D:/PD' }), path.join('D:/PD', 'LlmOnLan-strata-tmp'));
    assert.equal(s.tmpOf(root, {}), path.join(root, 'tmp'));
});

test('Strata: its place in the config (the external slot, one or the other of Basalt and Strata, 8 people at most), its name for people, document reading beside it', () => {
    const { gateNames } = require('../src/snapshot');
    const s = require('../src/strata');
    const c = strataBlock({ parallel: 8 });
    assert.equal(engineOf(c), 'external');
    const bad = (over) => ConfigSchema.safeParse({ external: { enabled: true, strata: { root: 'r' }, ...over } });
    assert.equal(bad({}).success, true);
    assert.equal(bad({ parallel: 9 }).success, false, 'nine people at once: refused, in a hand-written file too');
    assert.equal(bad({ basalt: { root: 'b', pack: 'p' } }).success, false, 'both: refused');
    assert.equal(ConfigSchema.safeParse({ external: { parallel: 48 } }).success, true, 'the ceiling is Strata\'s alone');
    // The farm empties and deletes folders in `root`: a whole drive is refused, so nothing of a drive can ever go.
    for (const r of process.platform === 'win32' ? ['C:\\', 'D:/', 'C:/x/..', '/', '\\\\server\\share\\'] : ['/', '/x/..']) assert.equal(bad({ strata: { root: r } }).success, false, r);
    assert.deepEqual(gateNames(c), { assistant: 'Qwen4 35B-A3B · Strata' });
    assert.equal(c.external.strata.model, 'qwen4-35b-a3b', 'a config of before the three: Qwen4');
    const named = (model, parallel = 2) => ({ strata: { root: 'r', model }, parallel });
    assert.deepEqual(s.LIBRARY.map((m) => bad(named(m.id)).success), [true, true, true]);
    assert.equal(bad(named('qwen3')).success, false, 'a model Strata does not serve here');
    assert.deepEqual([bad(named('mistral-5-nano', 4)).success, bad(named('mistral-5-nano', 5)).success, bad(named('muse-glimmer-1.5-30b', 8)).success], [true, false, true], 'Nano answers four at most');
    assert.deepEqual(gateNames(ConfigSchema.parse({ external: { enabled: true, ...named('mistral-5-nano') } })), { assistant: 'Mistral 5 Nano · Strata' });
    // Nano's engine answers 400 to a penalty, which a person can set in Open WebUI: it is left out on the way.
    assert.deepEqual(s.LIBRARY.map((m) => buildLitellmConfig(ConfigSchema.parse({ external: { enabled: true, baseUrl: 'http://127.0.0.1:8782/v1', ...named(m.id) } })).model_list[0].litellm_params.additional_drop_params), [undefined, ['presence_penalty', 'frequency_penalty', 'repetition_penalty', 'logit_bias'], undefined]);
    for (const m of s.LIBRARY) assert.doesNotThrow(() => ConfigSchema.parse({ external: s.blockFor({ vramGb: 96 }, 'r', m) }), m.id);
    assert.equal(backendInfo(c, {}).slots, 8, 'the gate\'s places are Strata\'s');
    assert.doesNotThrow(() => ConfigSchema.parse({ external: s.blockFor(homePc, 'r') }));
    assert.deepEqual([s.blockFor(homePc, 'r').enabled, s.blockFor(homePc, 'r').parallel, s.blockFor({ vramGb: 24 }, 'r').parallel], [false, 2, 4], 'set up switched off: Serve with Strata starts it');
    assert.equal(resolveOcrModel(c, ['qwen3.8:latest', 'gemma4:12b']), 'gemma4:12b', 'its reader: the small model, not Ollama\'s default');
    assert.equal(s.setupDir('F:/LlmOnLan', '/farm'), path.join('F:/LlmOnLan', 'strata'));
    assert.equal(s.setupDir(null, '/farm'), path.join('/farm', '.strata'));
    // The gate gives as many places as Strata has: the ninth person is told to wait, whatever the panel sent.
    const seats = seatsMod.createSeats({ capacity: () => backendInfo(c, {}).slots, idleReleaseSec: () => 900 });
    for (let i = 1; i <= 8; i++) assert.ok(seats.admit(`10.0.0.${i}`).ok, `person ${i}`);
    assert.equal(seats.admit('10.0.0.9').ok, false, 'the ninth waits');
});

test('Strata, a stand-in: it starts, answers under the name it gives, makes the request past its places wait, stops, says why a start failed; its pictures\' folder is emptied', async () => {
    const s = require('../src/strata'); const fake = require('./fake-strata');
    const root = fs.mkdtempSync(path.join(os.tmpdir(), 'lol-strata-'));
    const port = await new Promise((r) => { const x = require('http').createServer().listen(0, '127.0.0.1', () => { const p = x.address().port; x.close(() => r(p)); }); });
    const ex = strataBlock({ parallel: 2 }, root, port).external;
    try {
        assert.ok(/^Strata's program is not in .* Press Download beside Qwen4/.test((await s.start(ex)).message), 'an empty folder');
        if (!fake.install(root)) return 'skip';
        fs.mkdirSync(s.tmpOf(root), { recursive: true });
        fs.writeFileSync(path.join(s.tmpOf(root), 'left.png'), 'x');
        const lines = [];
        const r = await s.start(ex, { onLine: (l) => lines.push(l) });
        assert.deepEqual(r, { ok: true, model: fake.ID }, JSON.stringify(r));
        assert.ok(lines.includes('Loading the model…'), 'what it says goes to the panel');
        assert.equal(await s.healthy(ex.strata), true);
        assert.ok(!fs.existsSync(path.join(s.tmpOf(root), 'left.png')), 'a picture a crash left is gone');
        const seen = JSON.parse(fs.readFileSync(path.join(root, 'data', 'seen.json'), 'utf8'));
        assert.equal(seen.argv[0], 'launch');
        assert.equal(seen.env.HTTPS_PROXY, 'http://127.0.0.1:9', 'it runs in the sealed environment');
        // Five requests on two places: all answered, never more than two at once.
        const all = await Promise.all([1, 2, 3, 4, 5].map(() => fetch(`${s.baseUrlOf(ex.strata)}/chat/completions`, { method: 'POST', body: JSON.stringify({ model: fake.ID, messages: [] }) }).then((x) => x.status)));
        assert.deepEqual(all, [200, 200, 200, 200, 200]);
        const h = await (await fetch(`http://127.0.0.1:${port}/health`)).json();
        assert.deepEqual([h.most, h.served], [2, 5]);
        fs.writeFileSync(path.join(s.tmpOf(root), 'read.png'), 'x');
        assert.deepEqual(await s.stop(ex.strata), { ok: true });
        assert.equal(await s.healthy(ex.strata, 500), false, 'its server is gone');
        assert.ok(!fs.existsSync(path.join(s.tmpOf(root), 'read.png')), 'and its pictures with it');
        assert.deepEqual(await s.stop(ex.strata), { ok: true }, 'stopping a stopped one is no error');
        fs.writeFileSync(path.join(root, 'data', 'fail'), '');
        const f = await s.start(ex);
        assert.equal(f.ok, false);
        assert.ok(f.message.includes('Strata did not start') && f.message.endsWith('A graphics card is too full for this start.'), f.message);
        // The farm keeps no conversation. Its engine's log must say so, in the lines of this start, or it does not serve.
        fs.rmSync(path.join(root, 'data', 'fail'));
        const tier = path.join(root, 'data', 'tier');
        for (const [line, what] of [['strata serve: conversation cache: SSD tier in C:\\x\\1, up to 32768 MiB\n', 'a version that turns its folder on by itself'], ['', 'a version that says nothing of it: the line of the start before is not this one\'s']]) {
            fs.writeFileSync(tier, line);
            const k = await s.start(ex);
            assert.ok(k.ok === false && /^Strata was stopped: its engine did not say that it keeps no conversation on the disk/.test(k.message), `${what}: ${JSON.stringify(k)}`);
            assert.equal(await s.healthy(ex.strata, 500), false, `${what}: stopped`);
        }
        fs.rmSync(tier);
        const dump = path.join(root, 'app', 'strata-stall-4242.dmp'); fs.writeFileSync(dump, 'x');
        assert.equal((await s.start(ex)).ok, true, 'a folder on at an earlier start does not count');
        assert.ok(!fs.existsSync(dump) && fs.existsSync(path.join(root, 'app', 'strata.py')), 'what an engine stuck for a minute wrote of its memory is gone, and nothing else of the program');
    } finally { try { await s.stop(ex.strata); } catch { /* not started */ } try { s.removeTree(root); } catch { /* a file still held: a temporary folder */ } }
});

test('Strata, a stand-in, with each of the two other models: it starts under its own name, one after the other at the same context; an engine that keeps conversations on the disk, or says nothing of it, does not serve; what they write of a picture is emptied', async () => {
    const s = require('../src/strata'); const fake = require('./fake-strata');
    const root = fs.mkdtempSync(path.join(os.tmpdir(), 'lol-strata-'));
    const port = await new Promise((r) => { const x = require('http').createServer().listen(0, '127.0.0.1', () => { const p = x.address().port; x.close(() => r(p)); }); });
    const ex = (model, over = {}) => ({ ...strataBlock({ parallel: 2, ...over }, root, port).external, strata: { root, port, model } });
    const [, nano, glimmer] = s.LIBRARY;
    try {
        if (!fake.install(root, s.LIBRARY.map((m) => m.id))) return 'skip';
        for (const m of [nano, glimmer]) {
            // The folders and names of 0.2.48: nemochonk_kind.write_images, muse_kind.write_images. Deleted when a question ends; an engine killed in the middle leaves them.
            const left = ['strata-nemochonk-images/0a1b-2c-0.png', 'strata_muse_img_x1.png', 'nck12.tmp', 'strata-images-9/job-1/a.sve'].map((n) => path.join(s.tmpOf(root), n));
            for (const p of left) writeFile(p, 'x');
            const r = await s.start(ex(m.id), s.cardPlan({ vision: true, parallel: 2 }, 12, 1.5));
            assert.ok(r.ok, `${m.id}: ${JSON.stringify(r)}`);
            assert.notEqual(r.model, fake.ID);
            const seen = JSON.parse(fs.readFileSync(path.join(root, 'data', 'seen.json'), 'utf8'));
            assert.deepEqual([seen.env.NCX_KV_SSD_SPILL, seen.env.GLIMMER_VRAM_GIB, seen.argv[seen.argv.indexOf('--vram-reserve-mib') + 1]], ['0', undefined, '2816'], m.id);
            assert.ok(left.every((p) => !fs.existsSync(p)), 'what a crash left is gone at the start');
            for (const p of left) writeFile(p, 'x');
            assert.deepEqual(await s.stop(ex(m.id).strata), { ok: true });
            assert.ok(left.every((p) => !fs.existsSync(p)), 'and at the stop');
            const tier = path.join(root, 'data', 'tier');
            for (const line of [m === nano ? '[ncx] E12 DSA cold-KV SSD spill ON (auto)\n[ncx] READY: trunk\n' : '[glimmer] ready: a(res=1/13,spill=1) b\n', '']) {
                fs.writeFileSync(tier, line);
                const k = await s.start(ex(m.id));
                assert.ok(k.ok === false && /^Strata was stopped: its engine did not say that it keeps no conversation on the disk/.test(k.message), `${m.id}: ${JSON.stringify(k)}`);
                assert.equal(await s.healthy(ex(m.id).strata, 500), false);
            }
            fs.rmSync(tier);
        }
        assert.ok((await s.start(ex(s.QWEN4.id))).ok, 'and Qwen4 after them, as before');
    } finally { try { await s.stop(ex().strata); } catch { /* not started */ } try { s.removeTree(root); } catch { /* a file still held: a temporary folder */ } }
});

test('Strata\'s setup of a second model: its engine and its files only, beside the first; one already there is not downloaded again; an older Strata is brought up to date with the engine of the model it had, and never under a model that serves', async () => {
    const s = require('../src/strata'); const fake = require('./fake-strata');
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'lol-strata-')); const root = path.join(dir, 'strata');
    const [qwen, nano, glimmer] = s.LIBRARY;
    const asked = []; const packs = [];
    const engineOfUrl = (u) => path.basename(u);
    const deps = (over = {}) => ({
        download: async (url) => { asked.push(engineOfUrl(url)); const p = path.join(dir, path.basename(url)); fs.writeFileSync(p, 'x'); return { path: p }; },
        sha256File: async (p) => [s.CONTROL, ...s.LIBRARY.map((m) => m.engine)].find((a) => a.file === path.basename(p)).sha256,
        extract: async (zip, to) => { fake.install(path.join(dir, 'made')); fs.renameSync(path.join(dir, 'made', 'app'), to); fs.writeFileSync(path.join(to, 'VERSION'), `${s.VERSION}\r\n`); },
        freeBytes: async () => 500e9, ensurePack: async (f, to) => { packs.push(path.relative(root, path.join(to, f.file)).replace(/\\/g, '/')); }, ...over });
    const run = (model, over, hw = homePc) => s.setup({ hw, root, keepFree: 10e9, platform: 'win32', arch: 'x64', model }, deps(over));
    try {
        if (!fake.install(path.join(dir, 'try'))) return 'skip';
        await run(qwen);
        asked.length = 0; packs.length = 0;
        const keep = path.join(s.tmpOf(root), 'strata-images-1', 'being-read.png'); writeFile(keep, 'x');
        const block = await run(nano, { serving: () => true });
        assert.deepEqual(asked, [nano.engine.file], 'Strata itself is there');
        assert.deepEqual(packs, nano.files.map((f) => `models/mistral-5-nano/${f.file}`));
        assert.deepEqual([block.strata.model, block.enabled, block.parallel, block.contextLength, block.presencePenalty], ['mistral-5-nano', false, 2, 32768, null]);
        assert.ok(fs.existsSync(keep), 'a model serves meanwhile: the picture it reads stays');
        asked.length = 0;
        await run(nano);
        assert.deepEqual(asked, [], 'there already');
        await assert.rejects(run(glimmer, { freeBytes: async () => 20e9 }), /Muse Glimmer 1\.5 30B needs 28 GB free in .* and 20 GB are/);
        await assert.rejects(run(nano, {}, { ...homePc, ramGb: 31 }), /^Error: Mistral 5 Nano needs a computer with 64 GB/);
        // A farm that set Strata up before.
        fs.writeFileSync(path.join(root, 'app', 'VERSION'), '0.1.98\r\n'); fs.writeFileSync(path.join(root, qwen.mark), '0.1.98\n'); s.removeTree(path.join(root, nano.mark));
        assert.equal(s.outdated(root), true);
        await assert.rejects(run(glimmer, { serving: () => true }), /Muse Glimmer 1\.5 30B needs Strata 0\.1\.101, and this farm serves with an older one\. Switch to another engine first/);
        assert.deepEqual(asked, [], 'nothing touched under a model that serves');
        await run(glimmer);
        assert.deepEqual(asked, [s.CONTROL.file, qwen.engine.file, glimmer.engine.file]);
        assert.deepEqual([s.outdated(root), fs.readFileSync(path.join(root, qwen.mark), 'utf8').trim(), fs.readFileSync(path.join(root, glimmer.mark), 'utf8').trim()], [false, qwen.engine.version, glimmer.engine.version]);
        // Started while the newer one comes down (a review of 2027-01-01: part of the program that served was deleted): what is there is not touched, neither the program nor its engine.
        fs.writeFileSync(path.join(root, 'app', 'VERSION'), '0.1.98\r\n'); fs.writeFileSync(path.join(root, qwen.mark), '0.1.98\n'); s.removeTree(path.join(root, nano.mark)); writeFile(path.join(root, 'app', 'python', 'Lib', 'json.py'), 'x');
        const seen = () => [fs.readFileSync(path.join(root, 'app', 'VERSION'), 'utf8').trim(), fs.readFileSync(path.join(root, qwen.mark), 'utf8').trim(), fs.existsSync(path.join(root, 'app.part')), asked.every((f) => !fs.existsSync(path.join(dir, f)))];
        let on = false; asked.length = 0; const made = deps().extract; const got = deps().download;
        await assert.rejects(run(nano, { serving: () => on, extract: async (zip, to) => { await made(zip, to); on = qwen; } }), /^Error: Mistral 5 Nano needs Strata 0\.1\.101, and this farm serves with an older one\. Switch to another engine first/);
        assert.deepEqual([asked, ...seen(), fs.existsSync(path.join(root, 'app', 'python', 'Lib', 'json.py'))], [[s.CONTROL.file], '0.1.98', '0.1.98', false, true, true], 'during the program');
        assert.deepEqual([s.behind(root), s.halfWay(root, qwen)], [true, false], 'the one of before is whole');
        on = false; asked.length = 0;
        await assert.rejects(run(nano, { serving: () => on, download: async (url) => { const r = await got(url); if (url !== s.CONTROL.url) on = qwen; return r; } }), /Switch to another engine first/);
        assert.deepEqual([asked, ...seen()], [[s.CONTROL.file, qwen.engine.file], s.VERSION, '0.1.98', false, true], 'during the engine');
        // What that leaves: this farm's program, and the engine of before. The same model is downloaded again: its engine alone, once it does not serve.
        assert.deepEqual([s.halfWay(root, qwen), s.behind(root), s.missingBytes(root, qwen) >= qwen.engine.bytes, s.halfWay(root, glimmer)], [true, true, true, false]);
        asked.length = 0; await assert.rejects(run(qwen, { serving: () => qwen }), /Switch to another engine first/); assert.deepEqual(asked, []);
        await run(qwen); assert.deepEqual([asked, s.halfWay(root, qwen), s.behind(root)], [[qwen.engine.file], false, false]);
        // Just after a stop its own programs still hold their files: waited for, and the one before is never half deleted.
        const held = (ms) => { const c = require('child_process').spawn(path.join(root, 'app', 'python', 'python.exe'), ['-e', `console.log(1); setTimeout(() => {}, ${ms})`], { cwd: path.join(root, 'app'), stdio: ['ignore', 'pipe', 'ignore'], windowsHide: true }); const over = new Promise((r) => c.on('close', r)); return new Promise((r) => c.stdout.once('data', () => r({ over }))); };
        const older = () => { fs.writeFileSync(path.join(root, 'app', 'VERSION'), '0.1.98\r\n'); return path.join(root, 'app', 'VERSION'); };
        const list = () => fs.readdirSync(path.join(root, 'app'), { recursive: true }).length;
        let v = older(); let end = await held(1500);
        await run(qwen); assert.deepEqual([fs.readFileSync(v, 'utf8').trim(), fs.existsSync(path.join(root, 'app.old'))], [s.VERSION, false]); await end.over;
        if (process.platform === 'win32') {   // elsewhere a folder in use can be moved
            v = older(); const whole = list(); end = await held(2500);
            await assert.rejects(run(qwen, { heldMs: 300 }), /still in use \(E[A-Z]+\), so it was not replaced\. Wait a minute, then download again/); assert.deepEqual([list(), fs.readFileSync(v, 'utf8').trim()], [whole, '0.1.98']); await end.over;
        }
        s.removeTree(path.join(root, 'app')); assert.equal(s.halfWay(root, qwen), true, 'its program gone: the same way back');
    } finally { try { s.removeTree(dir); } catch { /* a temporary folder */ } }
});

test('Strata: a download that replaces it, a switch to it and its removal keep out of each other\'s way, before the engine that serves is stopped', () => {
    const up = fs.readFileSync(path.join(__dirname, '..', 'src', 'commands', 'up.js'), 'utf8').replace(/\r\n/g, '\n');   // the run of it: docs/spike/runs/closed-farm/strata-models.mjs
    const body = (from, to) => { const i = up.indexOf(from); assert.ok(i > 0, from); return up.slice(i, up.indexOf(to, i)); };
    const sw = body('async function setBackend(', 'const stopped = await stopEngine(from, progress)'); assert.ok(sw.includes("if (want === 'external' && config.external.strata && strataState.replacing) return { ok: false, error: UPDATING };"));
    assert.ok(body('async function startStrata(', 'strataMod.start(ex').includes('if (strataState.replacing) return { ok: false, message: UPDATING };'), 'whoever asks');
    const get = body('async function getStrataModel(', 'const setupStrataIn'); assert.ok(get.includes('strataState.replacing = !serving() && strataMod.behind(root);') && get.includes('finally { strataState.replacing = false; }'));
    const gone = body("runJob('engine', 'Removing Strata'", "message: `Strata is removed");
    assert.ok(gone.indexOf('await stopStrata()') < gone.indexOf('const late = strataGetting(); if (late) return late;') && gone.indexOf('const late') < gone.indexOf('patchConfigFile(') && !/await /.test(gone.slice(gone.indexOf('const late'))), 'a download asked while Strata stops: nothing is deleted under it');
});

test('Strata: one model removed. Its files, its engine and what Strata prepared for it go; the others, and a person\'s file, stay', () => {
    const s = require('../src/strata');
    const root = fs.mkdtempSync(path.join(os.tmpdir(), 'lol-strata-'));
    const [qwen, nano, glimmer] = s.LIBRARY;
    const packs = { [qwen.id]: 'qwen4-35b-a3b', [nano.id]: 'nemochonk-gsq-rco-iq3_xxs', [glimmer.id]: 'glimmer-gsq-rco-iq3_xxs' };
    const own = (m) => [m.mark, ...m.files.map((f) => path.join('models', m.dir, f.file)), path.join('data', 'packs', packs[m.id], 'x'), path.join('local', 'Strata', 'components', 'shapes', m.shape, 'engine', 'e.exe')];
    const there = (m) => own(m).filter((p) => fs.existsSync(path.join(root, p))).length;
    try {
        for (const m of s.LIBRARY) for (const p of own(m)) writeFile(path.join(root, p), 'x');
        writeFile(path.join(root, 'app', 'strata.py'), 'x');
        writeFile(path.join(root, 'models', nano.dir, 'tokenizer-serve', 'x'), 'made by Strata');
        writeFile(path.join(root, 'models', glimmer.dir, 'notes.txt'), 'mine');
        s.removeModel(root, nano);
        assert.deepEqual([there(qwen), there(nano), there(glimmer)], [own(qwen).length, 0, own(glimmer).length]);
        assert.ok(!fs.existsSync(path.join(root, 'models', nano.dir)) && fs.existsSync(path.join(root, 'app', 'strata.py')));
        s.removeModel(root, glimmer);
        assert.deepEqual([there(qwen), there(glimmer), fs.readdirSync(path.join(root, 'models', glimmer.dir))], [own(qwen).length, 0, ['notes.txt']]);
        s.removeModel(root, glimmer);   // already gone
        for (const m of [nano, glimmer]) for (const p of own(m)) writeFile(path.join(root, p), 'x');
        s.removeTree(path.join(root, qwen.mark));
        assert.ok(/stays: it holds something Strata did not make/.test(s.removeFiles(root)), 'the whole of it, known by any model\'s mark');
        assert.deepEqual(fs.readdirSync(root, { recursive: true }).map((x) => x.replace(/\\/g, '/')).sort(), ['models', `models/${glimmer.dir}`, `models/${glimmer.dir}/notes.txt`]);
    } finally { s.removeTree(root); }
});

test('Strata\'s setup: refused with no room; a file with another sum is deleted and nothing installed; else each file checked and the block switched off; a second run downloads nothing again', async () => {
    const s = require('../src/strata'); const fake = require('./fake-strata');
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'lol-strata-'));
    const root = path.join(dir, 'strata');
    const asked = []; const packs = [];
    const deps = (over = {}) => ({
        download: async (url) => { asked.push(url); const p = path.join(dir, path.basename(url)); fs.writeFileSync(p, 'x'); return { path: p }; },
        sha256File: async (p) => [s.CONTROL, ...s.LIBRARY.map((m) => m.engine)].find((a) => a.file === path.basename(p)).sha256,
        extract: async (zip, to) => { fake.install(path.join(dir, 'made')); fs.renameSync(path.join(dir, 'made', 'app'), to); },
        freeBytes: async () => 500e9, ensurePack: async (f) => { packs.push(f.file); }, ...over });
    const run = (over) => s.setup({ hw: homePc, root, keepFree: 10e9, platform: 'win32', arch: 'x64' }, deps(over));
    try {
        await assert.rejects(run({ freeBytes: async () => 40e9 }), /Strata needs 55 GB free in .* and 40 GB are/);
        await assert.rejects(s.setup({ hw: { ...homePc, ramGb: 16 }, root, keepFree: 0, platform: 'win32', arch: 'x64' }, deps()), /this one has 16 GB/);
        assert.equal(asked.length, 0, 'refused before anything is downloaded');
        await assert.rejects(run({ sha256File: async () => 'f'.repeat(64) }), /is not the file the farm knows .* It was deleted/);
        assert.ok(!fs.existsSync(path.join(dir, s.CONTROL.file)) && !fs.existsSync(path.join(root, 'app')), 'the wrong file is gone, nothing unpacked');
        if (!fake.install(path.join(dir, 'try'))) return 'skip';
        asked.length = 0;
        const block = await run();
        assert.deepEqual(block, s.blockFor(homePc, root));
        assert.deepEqual(asked, [s.CONTROL.url, s.QWEN4.engine.url]);
        assert.deepEqual(packs, s.QWEN4.files.map((f) => f.file), 'every file of the model through the check');
        assert.ok(!fs.existsSync(path.join(dir, s.QWEN4.engine.file)), 'the archives are not kept');
        await run();
        assert.equal(asked.length, 2, 'the second run: the two programs are there');
    } finally { try { s.removeTree(dir); } catch { /* a temporary folder */ } }
});

test('Strata removed: only what its setup made goes. A person\'s file in the folder stays, and the folder with it; a folder the setup did not make keeps everything', () => {
    const s = require('../src/strata');
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'lol-strata-'));
    const make = (name, mark) => {
        const root = path.join(dir, name);
        for (const f of ['app/strata.py', 'app.part/x', 'data/packs/p', 'home/h', 'local/Strata/e', 'roaming/r', 'tmp/a.png', ...s.LIBRARY.flatMap((m) => m.files.map((x) => path.join('models', m.dir, x.file)))]) writeFile(path.join(root, f), 'x');
        if (mark) writeFile(path.join(root, 'engine-ok'), '');
        return root;
    };
    const all = (root) => fs.readdirSync(root, { recursive: true }).map((x) => x.replace(/\\/g, '/')).sort();
    try {
        const clean = make('clean', true);
        assert.equal(s.removeFiles(clean), '');
        assert.ok(!fs.existsSync(clean), 'nothing else in it: the folder goes too');
        assert.equal(s.removeFiles(clean), '', 'already gone');
        const shared = make('shared', true);
        writeFile(path.join(shared, 'thesis.txt'), 'mine'); writeFile(path.join(shared, 'models', 'other.gguf'), 'mine');
        assert.ok(s.removeFiles(shared).includes(`The folder ${shared} stays`), 'and says which folder stays');
        assert.deepEqual(all(shared), ['models', 'models/other.gguf', 'thesis.txt']);
        const theirs = make('theirs', false); const before = all(theirs);
        assert.ok(/did not put them there/.test(s.removeFiles(theirs)));
        assert.deepEqual(all(theirs), before, 'a Strata a person installed: untouched');
        // A storage folder named `models`: the engine makes its folder for conversations beside it, empty (the farm lets it write none).
        const spill = path.join(dir, 'conversation-spill');
        fs.mkdirSync(spill); s.removeFiles(make('models/strata', true));
        assert.ok(!fs.existsSync(spill) && fs.existsSync(path.join(dir, 'models')), 'gone with it');
        writeFile(path.join(spill, 'x'), 'mine'); s.removeFiles(make('models/strata', true));
        assert.ok(fs.existsSync(path.join(spill, 'x')), 'never one that holds something');
    } finally { s.removeTree(dir); }
});

test('storage move: Strata is not one of the stores. It stays where it is, still set up, and the review before the move says so', withStorageRoot('strata', async (root) => {
    const old = path.join(root, 'A'); const D = path.join(root, 'D');
    const rig = storageRig(root, { storage: { dir: old } });
    const sroot = path.join(old, 'strata');
    rig.config.external.strata = { root: sroot, port: 8782 };
    writeFile(path.join(sroot, 'app', 'strata.py'), 'x'); writeFile(path.join(old, 'gguf', 'm.gguf'), 'weights');
    const plan = await rig.ops.planMove(D);
    assert.ok(plan.notes.some((n) => n.startsWith(`Strata stays in ${sroot}, and goes on working from there: do not delete that folder.`)), JSON.stringify(plan.notes));
    const r = await rig.move(D);
    assert.equal(r.ok, true, r.error);
    assert.ok(fs.existsSync(path.join(D, 'gguf', 'm.gguf')), 'the models moved');
    assert.ok(fs.existsSync(path.join(sroot, 'app', 'strata.py')) && !fs.existsSync(path.join(D, 'strata')), 'Strata did not');
    assert.equal(rig.config.external.strata.root, sroot);
}));

test('Strata removed: never what a link in its folder points to', () => {
    const s = require('../src/strata');
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'lol-strata-'));
    const kept = path.join(dir, 'kept'); const root = path.join(dir, 'strata');
    fs.mkdirSync(kept); fs.writeFileSync(path.join(kept, 'mine.txt'), 'x');
    fs.mkdirSync(path.join(root, 'models'), { recursive: true });
    fs.writeFileSync(path.join(root, 'models', 'ro.bin'), 'x'); fs.chmodSync(path.join(root, 'models', 'ro.bin'), 0o444);
    fs.symlinkSync(kept, path.join(root, 'link'), 'junction');
    s.removeTree(root);
    assert.ok(!fs.existsSync(root));
    assert.equal(fs.readFileSync(path.join(kept, 'mine.txt'), 'utf8'), 'x');
    assert.doesNotThrow(() => s.removeTree(root), 'already gone');
    fs.rmSync(dir, { recursive: true, force: true });
});

test('presets on a farm that serves with Strata: the engine and its settings stay, the words say Strata', () => {
    const box = { ...prBox('NVIDIA GeForce RTX 4070', 12, { installed: false, library: prLib([]) }), basalt: { engine: 'Strata', alias: 'assistant', label: 'Qwen4 35B-A3B', context: 32768, people: 2 } };
    const p = PR.picksFor(box).find((x) => x.id === 'balanced');
    assert.deepEqual([p.engine, p.engineLabel], ['external', 'Strata']);
    assert.ok(p.reasons[0].startsWith('Qwen4 35B-A3B on Strata stays as it is, 32k each for 2 people at once'), p.reasons[0]);
    for (const x of PR.picksFor(box)) assert.ok(!/Basalt/.test(JSON.stringify([x.reasons, x.what, x.engineLabel])), `${x.id}: ${JSON.stringify(x.reasons)}`);
});

const stModels = (over = {}) => require('../src/strata').LIBRARY.map((m, i) => ({
    id: m.id, name: m.name, maker: m.maker, licence: m.licence, terms: m.terms, about: m.about, takes: m.takes, needs: `a graphics card of 8 GB or more, and ${m.sold} GB of memory`,
    why: null, seats: [8, 4, 8][i], gb: [36, 39, 15][i], diskGb: [45, 42, 18][i], current: false, onDisk: false, ...over[m.id],
}));
test('panel: Strata\'s three models. What each is, what it takes and who may use it stand beside its button, before any download; one on this computer is served or removed, never downloaded again', () => {
    const forWhom = require('../src/strata').FOR_WHOM; const render = loadPanel();
    const sec = (st) => engSection(render(st), 'strata'); const row = (html, name) => { const i = html.indexOf(`<div class="mname">${name}</div>`); assert.ok(i > 0, name); const j = html.indexOf('<div class="mname">', i + 9); return html.slice(i, j < 0 ? undefined : j); };
    const strataSetup = { forWhom, why: null, gpu: 'NVIDIA GeForce RTX 4070', vramGb: 12, ramGb: 63, dir: 'C:\\lol\\strata', seats: 2, contextLength: 32768, models: stModels() };
    const offer = sec(adminState({ strataSetup }));
    for (const [id, name, gb, seats] of [['qwen4-35b-a3b', 'Qwen4 35B-A3B', 36, 8], ['mistral-5-nano', 'Mistral 5 Nano', 39, 4], ['muse-glimmer-1.5-30b', 'Muse Glimmer 1.5 30B', 15, 8]]) {
        const r = row(offer, name);
        assert.ok(r.includes(`data-strata-setup="${id}">Set up with it</button>`) && r.includes(`${gb} GB to download`) && r.includes(`Up to ${seats} people at once`) && /Needs a graphics card of 8 GB or more, and \d\d GB of memory/.test(r), r);
    }
    const [qwen, nano, glimmer] = ['Qwen4 35B-A3B', 'Mistral 5 Nano', 'Muse Glimmer 1.5 30B'].map((n) => row(offer, n).replace(/&#39;/g, "'"));
    assert.ok(qwen.includes('2.5 to 5 times faster than Ollama') && !qwen.includes('Not measured'));
    for (const r of [nano, glimmer]) assert.ok(/In our tests, on a big card held to the size of a small one, it wrote for one person (about )?\d+/.test(r) && !r.includes('ot measured') && r.includes('A picture waits until the answers being written are finished') && !/99\.\d/.test(r), r);
    assert.ok(nano.includes('34 to 36 GB in the computer\'s memory') && nano.includes('a business that sells access to it needs a separate one'), nano);
    assert.ok(glimmer.includes('Not for people under 18: Meta\'s usage policy says so.') && glimmer.includes('all the graphics memory your plugins leave'), glimmer);
    const poor = sec(adminState({ strataSetup: { ...strataSetup, models: stModels({ 'qwen4-35b-a3b': { why: 'Qwen4 35B-A3B needs a computer with 64 GB of memory' } }) } }));
    assert.ok(!poor.includes('data-strata-setup="qwen4') && poor.includes('needs a computer with 64 GB') && poor.includes('data-strata-setup="muse-glimmer'), 'the one it cannot run says why; the others stay offered');

    const strata = { port: 8782, dir: 'C:\\lol\\strata', forWhom, starting: false, running: true, why: null, contextLength: 32768, parallel: 2, maxSeats: 4, vision: true, room: null,
        models: stModels({ 'mistral-5-nano': { current: true, onDisk: true }, 'qwen4-35b-a3b': { onDisk: true } }) };
    const backend = { engine: 'external', alias: 'assistant', model: 'Mistral 5 Nano · Strata', contextLength: 32768, contextPerSlot: 32768, slots: 2, baseUrl: 'http://127.0.0.1:8782/v1' };
    const st = adminState({ backend, strata, externalConfigured: true }); const on = sec(st);
    assert.ok(on.includes('Model: Mistral 5 Nano.') && row(on, 'Mistral 5 Nano').includes('>serving</span>') && !/data-id="mistral/.test(on), 'the one that serves: no button');
    assert.ok(/data-stmodel="serve" data-id="qwen4-35b-a3b">Serve</.test(on) && /data-stmodel="remove" data-id="qwen4-35b-a3b">Remove</.test(on) && !/data-stmodel="download" data-id="qwen4/.test(on), 'on the disk: served or removed');
    assert.ok(/data-stmodel="download" data-id="muse-glimmer-1\.5-30b">Download 15 GB</.test(on));
    assert.ok(on.includes('What a longer context takes was not measured with this model') && !on.includes('full contexts of'), 'Qwen4\'s measures are not said of another model');
    // An update cut short: this farm's program, the engine of before. The model that is chosen offers its download again. And while a download replaces Strata itself, nothing starts it.
    const half = sec(adminState({ strata: { ...strata, running: false, models: stModels({ 'qwen4-35b-a3b': { current: true, gb: 1, diskGb: 9 } }) }, externalConfigured: true }));
    assert.ok(/<span class="badge on">chosen<\/span><button class="start" data-stmodel="download" data-id="qwen4-35b-a3b">Download 1 GB</.test(row(half, 'Qwen4 35B-A3B')) && half.includes('last update was cut short') && !on.includes('cut short'), row(half, 'Qwen4 35B-A3B'));
    const updating = 'Strata itself is being brought up to date by the download that runs: a few minutes, not the whole download. Then serve it.';
    const busy = sec(adminState({ strata: { ...strata, running: false, updating }, externalConfigured: true })); assert.ok(/data-serve="strata" disabled/.test(busy) && busy.includes(updating) && /data-stmodel="serve" data-id="qwen4-35b-a3b" disabled/.test(busy));
    // A farm updated over an older one's Strata: it serves, and says which one it is and how it is brought up to date.
    const older = sec(adminState({ backend, strata: { ...strata, older: true }, externalConfigured: true })); assert.ok(older.includes('<b>This Strata was set up by an older version of the farm.</b> It goes on serving as it is.') && !on.includes('older version of the farm'));
    const src = fs.readFileSync(path.join(__dirname, '..', 'src', 'admin', 'index.html'), 'utf8');
    assert.ok(src.includes("post('/lol/admin/strata-model', { id: m.id, action }") && src.includes("post('/lol/admin/strata-setup', { id: b.dataset.strataSetup }"));
});

test('panel: Strata has its own section beside Ollama. Who it is for first; set up or why it cannot run; its switch, its settings (8 at most), Start when it stopped, Remove when it does not serve', () => {
    const forWhom = require('../src/strata').FOR_WHOM;
    const render = loadPanel();
    const strataSetup = { forWhom, why: null, gpu: 'NVIDIA GeForce RTX 4070', vramGb: 12, ramGb: 63, dir: 'C:\\lol\\strata', seats: 2, contextLength: 32768, models: stModels() };
    const offer = render(adminState({ strataSetup }));
    const sec = (html) => engSection(html, 'strata');
    assert.ok(sec(offer).includes('For a few people, not for a class: they share its speed'), 'who it is for');
    assert.ok(/<button class="start" data-strata-setup="qwen4-35b-a3b">Set up with it<\/button>/.test(offer) && offer.includes('36 GB to download, 45 GB of the disk in all'), 'what it takes');
    assert.ok(engSummary(offer, 'strata').includes('not set up · for a few people'), engSummary(offer, 'strata'));
    assert.ok(/data-strata-setup="qwen4-35b-a3b" disabled/.test(render(adminState({ strataSetup, download: { label: 'x', done: false } }))), 'off while another download runs');
    const cannot = render(adminState({ strataSetup: { ...strataSetup, why: 'Strata needs a computer with 64 GB of memory' } }));
    assert.ok(sec(cannot).includes('Strata needs a computer with 64 GB of memory') && !cannot.includes('data-strata-setup'), 'the reason, no button');
    assert.ok(engSummary(cannot, 'strata').includes('cannot run on this computer'));
    assert.ok(!render(adminState()).includes('eng-strata'), 'where it could never run: nothing of it');

    const strata = { port: 8782, dir: 'C:\\lol\\strata', forWhom, starting: false, running: false, why: null, contextLength: 32768, parallel: 2, maxSeats: 8, vision: true, models: stModels({ 'qwen4-35b-a3b': { current: true, onDisk: true } }) };
    const standby = render(adminState({ strata, externalConfigured: true }));
    assert.ok(/data-serve="strata">Serve with Strata<\/button>/.test(standby), 'the switch');
    assert.ok(!standby.includes('id="eng-external"'), 'one section for it, not two');
    assert.ok(/id="stseats" type="number" min="1" max="8" value="2"/.test(standby) && /id="stvis" type="checkbox" checked/.test(standby), 'its settings');
    assert.ok(/data-strata="settings" disabled/.test(standby) && /data-strata="remove">Remove Strata/.test(standby), 'Apply waits for a change; Remove');
    const unfit = render(adminState({ strata: { ...strata, why: 'Update the driver.' }, externalConfigured: true }));
    assert.ok(/data-serve="strata" disabled/.test(unfit) && sec(unfit).includes('Update the driver.'), 'set up on a computer that cannot run it now: the switch is off and says why');

    const failed = render(adminState({ strata: { ...strata, bootError: 'Strata did not start: the card is too full.' }, externalConfigured: true }));
    assert.ok(engSummary(failed, 'strata').includes('could not start · the farm serves with Ollama for now') && engIsOpen(failed, 'strata') && sec(failed).includes('Strata did not start: the card is too full.'), engSummary(failed, 'strata'));

    const backend = { engine: 'external', alias: 'assistant', model: 'Qwen4 35B-A3B · Strata', contextLength: 32768, contextPerSlot: 32768, slots: 2, slotsVerified: false, baseUrl: 'http://127.0.0.1:8782/v1' };
    const on = render(adminState({ backend, strata: { ...strata, running: true }, externalConfigured: true }));
    assert.ok(engSummary(on, 'strata').includes('serving · 2 at 32k') && engIsOpen(on, 'strata'), engSummary(on, 'strata'));
    assert.ok(/data-strata="remove" disabled/.test(on), 'no Remove under a chat');
    assert.ok(!on.includes('a server this farm does not run') && on.includes('Serving with Strata, which this farm starts and stops.'), 'its own words');
    const down = render(adminState({ backend, strata, externalConfigured: true }));
    assert.ok(down.includes('Strata is stopped') && /data-strata="start">Start/.test(down) && engSummary(down, 'strata').includes('stopped'));
    const loading = render(adminState({ backend, strata: { ...strata, starting: true, running: true }, externalConfigured: true }));
    assert.ok(engSummary(loading, 'strata').includes('starting') && sec(loading).includes('loading…'));
    // The switch, both ways: its cost is said, and the name in the settings is the external slot's.
    const sent = []; const asked = [];
    const press = loadPanel({ confirm: (m) => { asked.push(m); return true; }, fetch: (u, o) => { if (o && o.method === 'POST') sent.push([u, JSON.parse(o.body)]); return new Promise(() => {}); } });
    const st = adminState({ strata, externalConfigured: true });
    press(st); press.engineClick(st, 'strata', { dataset: {}, disabled: false });
    assert.deepEqual(sent[0], ['/lol/admin/backend', { engine: 'external' }]);
    assert.ok(asked[0].startsWith('Switch to Strata? It loads its model: about a minute'), asked[0]);
    assert.ok(!/keeps running and keeps its share of the GPU/.test(render.switchConfirm(adminState({ backend, strata: { ...strata, running: true } }), 'ollama')), 'the farm stops its own Strata');
});

test('Strata: the context is the operator\'s. Every size up to what the model reads, whatever the card; only what is no size of the model is refused; a size written in the file is kept', () => {
    const s = require('../src/strata');
    const ex = { contextLength: 32768, parallel: 2, vision: true }; const tiny = { vramGb: 8, ramGb: 63 };
    for (const w of s.WINDOWS) if (w !== 32768) assert.deepEqual(s.settingsPatch({ contextLength: w, parallel: 4, vision: true }, ex, tiny), { patch: { contextLength: w, parallel: 4, vision: true } }, String(w));
    assert.equal(s.WINDOWS[s.WINDOWS.length - 1], 1048576, 'all the model reads');
    assert.ok(s.WINDOWS.includes(s.WINDOW));
    for (const bad of [2097152, 0, -1, '131072', 100000.5, null, NaN]) assert.match(s.settingsPatch({ contextLength: bad, parallel: 2, vision: true }, ex, tiny).error, /^Context per person: 8k.*1M tokens/, String(bad));
    assert.deepEqual(s.settingsPatch({ contextLength: 32768, parallel: 2, vision: true }, ex, tiny), { same: true });
    assert.deepEqual(s.settingsPatch({ contextLength: 100000, parallel: 1, vision: true }, { ...ex, contextLength: 100000 }, tiny).patch, { contextLength: 100000, parallel: 1, vision: true }, 'a size of the file, kept');
    assert.deepEqual(s.settingsPatch({ parallel: 3, vision: true }, ex, tiny).patch.contextLength, 32768, 'not said: as it is');
    assert.match(s.settingsPatch({ contextLength: 65536, parallel: 8, vision: true }, ex, tiny).error, /People at once: 1 to 4/);
    assert.match(s.settingsPatch({ contextLength: 65536, parallel: 2 }, ex, tiny).error, /Pictures/);
    const a = s.launchArgs({ ...strataBlock().external, contextLength: 1048576 });
    assert.equal(a[a.indexOf('--context') + 1], '1048576', 'what it is started with');
});

// "Leave room for other programs" (the owner, 2027-01-01 21:41: "Yes definitely we want this asap").
const roomFarm = (ext = {}, more = {}) => { const c = defaultConfig(); Object.assign(c, { ocr: { ...c.ocr, enabled: false }, embed: { ...c.embed, enabled: false } }, more); c.external = { ...strataBlock(ext).external }; return c; };
const roomGpu = (vramGb) => ({ ...homePc, vramGb });
test('Strata: leave room for other programs. What is asked is kept free beside the 1.3 GB and the plugins, each counted once, running or not; a card that much smaller for the model; never more than leaves the model its 8 GB', () => {
    const s = require('../src/strata');
    assert.equal(ConfigSchema.parse({ external: { enabled: true, strata: { root: 'r' } } }).external.leaveGb, 0, 'none until it is asked, and in a file of before');
    for (const bad of [-1, 1.5, '4']) assert.equal(ConfigSchema.safeParse({ external: { enabled: true, leaveGb: bad, strata: { root: 'r' } } }).success, false, String(bad));
    // The promise, for every card and every size: what its engine is told to leave holds the room, the base and the plugins' share.
    const embed = { embed: { ...defaultConfig().embed, enabled: true } }; const ocr = { ocr: { ...defaultConfig().ocr, enabled: true } }; const svg = { svg: { ...defaultConfig().svg, enabled: true } };
    for (const [name, on] of [['nothing on', {}], ['document search', embed], ['search and reading', { ...embed, ...ocr }], ['search and the tracer', { ...embed, ...svg }]]) for (const vram of [8, 10, 12, 16, 24, 32, 48, 96]) {
        const hw = roomGpu(vram); const most = s.mostLeft(roomFarm({}, on), hw);
        for (let n = 1; n <= most; n++) {
            const c = roomFarm({ leaveGb: n }, on); const plugins = s.pluginsGib(c, hw); const p = s.cardPlan(c.external, vram, plugins); const what = `${name}, ${n} of ${vram}`;
            assert.ok(p.reserveMib >= (n + plugins) * 1024 + 1280, `${what}: ${p.reserveMib}`);
            assert.ok(vram * 1024 - p.reserveMib >= 6.5 * 1024, `${what}: the model keeps what it needs to start (Nano's launcher, told of less than 1 GB, would take all the card): ${vram * 1024 - p.reserveMib}`);
        }
    }
    const most = (on, v) => s.mostLeft(roomFarm({}, on), roomGpu(v));
    assert.deepEqual([most({}, 8), most({}, 12), most({}, 16), most(embed, 16), most({ ...embed, ...ocr }, 24), most(svg, 16)], [0, 4, 8, 8, 7, 0], 'the most: document search can go to the processor, the others keep their share');
    // Document search: counted whether it runs or not, and on the processor once the model has under 10 GB (as on a small card).
    const plug = (n, on, v) => s.pluginsGib(roomFarm({ leaveGb: n }, on), roomGpu(v));
    assert.deepEqual([plug(4, embed, 16), plug(6, embed, 16), plug(7, embed, 16), plug(4, { ...embed, ...ocr }, 24), plug(4, { ...embed, ...ocr }, 16)], [1.5, 1.5, 0, 10.5, 1.5]);
    const fills = (n, v, on = {}) => s.fillsCard(roomFarm({ leaveGb: n }, on), { vramGb: v });
    assert.deepEqual([fills(0, 8), fills(0, 12), fills(2, 12), fills(3, 12), fills(6, 16), fills(7, 16), fills(5, 24, ocr), fills(6, 24, ocr)], [true, false, false, true, false, true, false, true]);
    // None: as before this setting, word for word.
    assert.deepEqual(s.cardPlan({ vision: true, parallel: 4, leaveGb: 0 }, 24, 2.5), s.cardPlan({ vision: true, parallel: 4 }, 24, 2.5));
    assert.deepEqual([s.cardPlan({ vision: true, parallel: 2, leaveGb: 4 }, 24).reader, s.cardPlan({ vision: true, parallel: 2, leaveGb: 1 }, 24).reader], ['cpu', 'gpu'], 'the reader of pictures as on that smaller card');
    // More than the card can give now (written in the file, or a plugin turned on since): what it can give, and the farm starts.
    assert.deepEqual(s.cardPlan({ vision: true, parallel: 2, leaveGb: 40 }, 16), s.cardPlan({ vision: true, parallel: 2, leaveGb: 8 }, 16));
    assert.deepEqual(s.cardPlan({ vision: true, parallel: 2, leaveGb: 4 }, 8), s.cardPlan({ vision: true, parallel: 2 }, 8));
    // What each engine is told.
    const [qwen, nano, glimmer] = s.LIBRARY; const told = (m) => { const ex = { ...strataBlock({ leaveGb: 4 }).external, strata: { root: 'r', port: 8782, model: m.id } }; const a = s.launchArgs(ex, s.cardPlan(ex, 16, 1.5)); const i = a.indexOf('--vram-reserve-mib'); return i < 0 ? null : a[i + 1]; };
    assert.deepEqual([told(qwen), told(nano), told(glimmer)], ['6912', '6912', '6912']);
});

test('Strata: leave room for other programs, as the panel asks it. Not said, it stays; past the most, the answer says the most; one the card can no longer give does not stop another change; another model keeps it, Remove takes it', () => {
    const s = require('../src/strata'); const hw = roomGpu(16); const ask = (b, ex, most = 8) => s.settingsPatch({ contextLength: 32768, parallel: 2, vision: true, ...b }, { contextLength: 32768, parallel: 2, vision: true, leaveGb: 0, ...ex }, hw, most);
    assert.deepEqual([ask({ leaveGb: 4 }).patch, ask({ leaveGb: 0 }, { leaveGb: 4 }).patch, ask({ leaveGb: 0 }), ask({}, { leaveGb: 4 })], [{ contextLength: 32768, parallel: 2, vision: true, leaveGb: 4 }, { contextLength: 32768, parallel: 2, vision: true, leaveGb: 0 }, { same: true }, { same: true }]);
    assert.equal(ask({ leaveGb: 9 }).error, 'Room for other programs: 8 GB at most on this card. The model needs the rest to start.');
    assert.equal(ask({ leaveGb: 1 }, {}, 0).error, 'Room for other programs: this card has none to give. The model needs all of it to start.');
    for (const bad of [-1, 2.5, '4', null, NaN]) assert.match(ask({ leaveGb: bad }).error || '', /^Room for other programs: 0 to 8 GB/, String(bad));
    assert.deepEqual(ask({ leaveGb: 8, parallel: 1 }, { leaveGb: 8 }, 6).patch, { contextLength: 32768, parallel: 1, vision: true }, 'asked when the card could give it');
    for (const n of [5, 8]) assert.equal(ask({ leaveGb: 6, parallel: n }).patch.parallel, n, 'the people are not refused: the panel warns');
    const up = fs.readFileSync(path.join(__dirname, '..', 'src', 'commands', 'up.js'), 'utf8');
    assert.ok(!('leaveGb' in s.blockFor(hw, 'r')), 'Serve with another model writes its settings, and not this one: it stays');
    assert.ok(up.includes('const { strata, contextLength, parallel, vision, leaveGb, presencePenalty, model, label, ...rest } = raw.external || {};'), 'Remove Strata takes it out of the file');
    assert.ok(up.includes('strataMod.settingsPatch(b, ex, hw, strataMod.mostLeft(config, hw))'));
    assert.ok(up.includes('const plugins = ex.leaveGb ? strataMod.pluginsGib(config, hw) : strataShare();'), 'once a room is asked, every plugin that is on is counted, running or not');
});

test('Strata: going back to farm-v0.0.74. Its file holds no name that farm refuses unless the person used what is new: the room, or another model than Qwen4', () => {
    const s = require('../src/strata'); const { patchSection } = require('../src/configFile'); const [qwen, nano] = s.LIBRARY;
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'lol-strata-')); const file = path.join(dir, 'lol.config.json'); const ext = () => JSON.parse(fs.readFileSync(file, 'utf8')).external;
    const up = fs.readFileSync(path.join(__dirname, '..', 'src', 'commands', 'up.js'), 'utf8').replace(/\r\n/g, '\n');
    try {
        assert.ok(up.includes("patchSection(configPath, section, section === 'external' ? strataMod.onFile(patch) : patch)"), 'every write of the external block goes by it');
        fs.writeFileSync(file, '{}'); const save = (x) => patchSection(file, 'external', s.onFile(x));
        save({ ...s.blockFor(roomGpu(16), 'r'), leaveGb: 0 }); assert.deepEqual([Object.keys(ext().strata), 'leaveGb' in ext()], [['root', 'port'], false], 'a setup with Qwen4');
        save({ leaveGb: 4 }); save({ strata: { root: 'r', port: 8782, model: nano.id } }); assert.deepEqual([ext().leaveGb, ext().strata.model], [4, nano.id], 'what was asked is kept');
        save({ leaveGb: 0, strata: { root: 'r', port: 8782, model: qwen.id } }); assert.deepEqual([ext().strata, 'leaveGb' in ext()], [{ root: 'r', port: 8782 }, false], 'and taken out again, by an undo too');
        assert.equal(ConfigSchema.parse({ external: ext() }).external.strata.model, qwen.id, 'read back: Qwen4');
        save({ basalt: null }); assert.equal(ext().basalt, null);
    } finally { s.removeTree(dir); }
});

test('Strata\'s setup over an older one: Strata is free again before the hour the model takes; the new program waits for a file still held, and if it never comes free the one before is back; no internet is said in words; a switch under way is not disturbed', async () => {
    const s = require('../src/strata'); const fake = require('./fake-strata'); const cp = require('child_process');
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'lol-strata-')); const root = path.join(dir, 'strata'); const [qwen, , glimmer] = s.LIBRARY; const order = []; let hold = 0; let over = Promise.resolve();
    const version = () => fs.readFileSync(path.join(root, 'app', 'VERSION'), 'utf8').trim();
    const deps = (x = {}) => ({
        download: async (url) => { const p = path.join(dir, path.basename(url)); fs.writeFileSync(p, 'x'); return { path: p }; },
        sha256File: async (p) => [s.CONTROL, ...s.LIBRARY.map((m) => m.engine)].find((a) => a.file === path.basename(p)).sha256,
        extract: async (zip, to) => {
            fake.install(path.join(dir, 'made')); fs.renameSync(path.join(dir, 'made', 'app'), to); fs.writeFileSync(path.join(to, 'VERSION'), `${s.VERSION}\r\n`);
            if (hold) { const c = cp.spawn(process.execPath, ['-e', `console.log(1); setTimeout(() => {}, ${hold})`], { cwd: to, stdio: ['ignore', 'pipe', 'ignore'], windowsHide: true }); over = new Promise((r) => c.on('close', r)); await new Promise((r) => c.stdout.once('data', r)); }
        },
        freeBytes: async () => 500e9, ready: () => order.push(`ready, ${version()}`), ensurePack: async () => { order.push('a file of the model'); }, ...x });
    const run = (model, x) => s.setup({ hw: homePc, root, keepFree: 10e9, platform: 'win32', arch: 'x64', model }, deps(x)); const older = () => fs.writeFileSync(path.join(root, 'app', 'VERSION'), '0.1.98\r\n');
    try {
        if (!fake.install(path.join(dir, 'try'))) return 'skip';
        await run(qwen); older(); order.length = 0;
        await run(glimmer); assert.deepEqual([order[0], new Set(order.slice(1)).size, order.length], [`ready, ${s.VERSION}`, 1, 1 + glimmer.files.length], 'its program and engines first, then word that Strata is free, then the files');
        if (process.platform === 'win32') {
            older(); hold = 1200; await run(qwen); assert.equal(version(), s.VERSION, 'waited for'); await over;
            older(); hold = 2500; await assert.rejects(run(qwen, { heldMs: 300 }), /a file of it is in use \(E[A-Z]+\)\. The one before is back\. Wait a minute, then download again/); assert.deepEqual([version(), fs.existsSync(path.join(root, 'app.old'))], ['0.1.98', false]); await over; hold = 0;
        }
        older(); const lost = async () => { throw Object.assign(new Error('getaddrinfo ENOTFOUND github.com'), { code: 'ENOTFOUND', hostname: 'github.com' }); };
        await assert.rejects(run(qwen, { download: lost }), /^Error: The download could not reach the internet \(ENOTFOUND, github\.com\)\. Check this computer's connection/); assert.equal(version(), '0.1.98', 'and nothing was replaced');
        await assert.rejects(run(qwen, { download: async () => { throw new Error('the disk is full'); } }), /^Error: the disk is full$/, 'another fault keeps its own words');
        s.removeTree(path.join(root, 'app')); assert.match((await s.start(strataBlock({ strata: { root, port: 8782 } }).external)).message, /^Strata's program is not in .*Press Download beside Qwen4 35B-A3B: it puts back what is missing\.$/);
        const up = fs.readFileSync(path.join(__dirname, '..', 'src', 'commands', 'up.js'), 'utf8').replace(/\r\n/g, '\n');
        assert.ok(up.includes('ready: () => { strataState.replacing = false; }'), 'the panel\'s Serve with Strata comes back then');
        const d = up.slice(up.indexOf("if (action === 'download') {", up.indexOf('function strataModelAction('))); assert.ok(d.indexOf('if (busy() && strataMod.behind(root)) return busyErr();') > 0 && d.indexOf('busyErr()') < d.indexOf('runDownload('), 'a switch that runs may need the Strata it would replace');
    } finally { await over; try { s.removeTree(dir); } catch { /* a temporary folder */ } }
});

test('Strata on two cards, and Nano\'s controls: one card, the one the farm has measured; what a person can set in a chat and its engine refuses is left out', async () => {
    const s = require('../src/strata'); const ex = strataBlock().external;
    const gpu = (x) => { const a = s.launchArgs(ex, { reserveMib: 1280, reader: 'cpu', ...x }); const i = a.indexOf('--gpu'); return i < 0 ? null : a[i + 1]; };
    assert.deepEqual([gpu({}), gpu({ cards: 1 }), gpu({ cards: 2 })], [null, null, '0'], 'one card: the command it had');
    assert.ok(fs.readFileSync(path.join(__dirname, '..', 'src', 'commands', 'up.js'), 'utf8').includes('cards: hw.cards'));
    const { detectHardware } = require('../src/systemInfo'); assert.ok(Number.isInteger((await detectHardware()).cards));
    assert.deepEqual(s.LIBRARY[1].drops, ['presence_penalty', 'frequency_penalty', 'repetition_penalty', 'logit_bias']);
});

test('Strata: Glimmer reads pictures on the processor where the plugins leave it too little of the card: never less for the model on a card of 24 GB than on one of 12; the two others as before', () => {
    const s = require('../src/strata'); const [qwen, nano, glimmer] = s.LIBRARY; const plan = (m, v, plugins, x = {}) => s.cardPlan({ vision: true, parallel: 4, strata: { root: 'r', model: m.id }, ...x }, v, plugins); const keeps = (v, p) => v * 1024 - p.reserveMib;
    assert.deepEqual([plan(glimmer, 24, 0).reader, plan(glimmer, 24, 1.5).reader, plan(glimmer, 24, 9).reader, plan(glimmer, 24, 10.5).reader, plan(glimmer, 32, 9).reader], ['gpu', 'gpu', 'cpu', 'cpu', 'gpu']);
    assert.ok(keeps(24, plan(glimmer, 24, 10.5)) > keeps(12, plan(glimmer, 12, 0, { parallel: 2 })), 'document reading and search on, four people');
    for (const m of [qwen, nano]) assert.equal(plan(m, 24, 10.5).reader, 'gpu', m.name);
});

test('Strata: leave room for other programs. What the panel is told: what the model keeps, the context that fits, and what moves to the processor; document reading stays off the card', () => {
    const s = require('../src/strata'); const on = { embed: { ...defaultConfig().embed, enabled: true }, ocr: { ...defaultConfig().ocr, enabled: true } };
    const v = s.leaveView(roomFarm({ leaveGb: 4 }, on), roomGpu(16));
    assert.deepEqual([v.asked, v.given, v.most, v.rows.length], [4, 4, 8, 9]);
    assert.deepEqual([v.rows[0], v.rows[4], v.rows[6], v.rows[7]].map((r) => [r.keeps, r.plugins, r.context, r.moves.join()]), [[14.8, 0, 9.5, ''], [9.3, 1.5, 4, 'scans'], [7.3, 1.5, 2, 'scans'], [7.8, 0, 2.5, 'search,scans']]);
    assert.deepEqual(s.leaveView(roomFarm({ enabled: false, leaveGb: 7 }, on), roomGpu(16)).rows, v.rows, 'the same before it serves');
    const big = s.leaveView(roomFarm({ leaveGb: 4 }, on), roomGpu(24)); assert.deepEqual([big.rows[1].moves, big.rows[2].moves], [[], ['pictures']], 'document reading has its 9 GB there');
    assert.deepEqual(s.leaveView(roomFarm({ vision: false }, on), roomGpu(24)).rows[2].moves, [], 'pictures off: nothing to say of them');
    const over = s.leaveView(roomFarm({ leaveGb: 8 }, { svg: { ...defaultConfig().svg, enabled: true } }), roomGpu(24)); assert.deepEqual([over.asked, over.given, over.most], [8, 6, 6]);
    assert.deepEqual(s.leaveView(roomFarm({}, on), roomGpu(8)).most, 0);
    // The reader of pictures holds its part of the card beside the conversations, where it is on the card.
    const beside = (vision, v2 = 24) => Math.round(s.leaveView(roomFarm({ vision }, {}), roomGpu(v2)).rows[0].context * 10) / 10; assert.deepEqual([beside(true), beside(false), beside(true, 16), beside(false, 16)], [15.9, 17.5, 9.5, 9.5]);
    // No room asked: the plugins are counted as the start counts them (one that runs already is not), by the same function.
    assert.deepEqual([s.leaveView(roomFarm({}, on), roomGpu(24), 1.5).rows[0].plugins, s.leaveView(roomFarm({}, on), roomGpu(24), 1.5).rows[1].plugins], [1.5, 10.5]);
    const upjs = fs.readFileSync(path.join(__dirname, '..', 'src', 'commands', 'up.js'), 'utf8'); assert.ok(upjs.includes('ex.leaveGb ? strataMod.pluginsGib(config, hw) : strataShare()') && upjs.includes('strataMod.leaveView(config, hw, strataShare())'));
    // Document reading's model (Ollama) would take the room: under 24 GB it is told to stay in the computer's memory.
    const off = (n, v2, x = {}) => s.readsOffCard(roomFarm({ leaveGb: n, ...x }, on), roomGpu(v2));
    assert.deepEqual([off(4, 16), off(0, 16), off(4, 24), off(4, 16, { enabled: false }), s.readsOffCard(defaultConfig(), roomGpu(16))], [true, false, false, false, false]);
    const svc = makeServices().find((x) => x.id === 'ocr').desc; const rt = (host) => ({ pluginKey: () => 'k', resolveOcrModel: () => 'm', isLocalHost: (h) => /127\.0\.0\.1/.test(h), reachable: [host], readsOffCard: () => true });
    const ctx = svc.makeCtx(defaultConfig(), rt('http://127.0.0.1:11434')); assert.equal(ctx.offCard, true); assert.equal(svc.makeCtx(defaultConfig(), rt('http://10.1.2.3:11434')).offCard, false, 'another computer\'s card is its own');
    assert.equal(svc.makeCtx(defaultConfig(), { ...rt('http://127.0.0.1:11434'), readsOffCard: undefined }).offCard, false);
    const extractMod = require('../src/extract'); const had = fs.existsSync(extractMod.WORK);
    try { const env = (o) => { let e; extractMod.spawnExtract(defaultConfig(), { key: 'k', model: 'm', ollamaUrl: 'u', ...o }, (c, a, x) => { e = x.env; return { pid: null, on() {} }; }); return e.OCR_OFF_CARD; }; assert.deepEqual([env({ offCard: true }), env({})], ['1', '0']); }
    finally { if (had) fs.mkdirSync(extractMod.WORK, { recursive: true }); }
    const py = fs.readFileSync(path.join(__dirname, '..', 'src', 'pysvc', 'ocr_processor.py'), 'utf8'); assert.equal((py.match(/"images": \[image_base64\],\n\s+\*\*self\.extra/g) || []).length, 2, 'both of its requests');
    const up = fs.readFileSync(path.join(__dirname, '..', 'src', 'commands', 'up.js'), 'utf8');
    assert.ok(up.includes('if (svc.ctx.model === want && !!svc.ctx.offCard === offCard) return;'), 'a change of the setting restarts the reader, as a change of its model does');
    assert.ok(up.includes('if (offCard && !was.offCard) await ollama.evictModel(new URL(was.ollamaUrl).origin, was.model);'), 'and what Ollama still held on the card leaves it at once');
});

test('panel: Strata\'s context, with what it can take on this computer said before Apply. It warns, and Apply stays on', () => {
    const forWhom = require('../src/strata').FOR_WHOM; const { WINDOWS, ROOM } = require('../src/strata');
    const strata = { port: 8782, dir: 'C:\\lol\\strata', forWhom, starting: false, running: false, why: null, contextLength: 32768, parallel: 2, maxSeats: 8, vision: true, windows: WINDOWS, room: { ...ROOM, vramGb: 12, ramGb: 64 } };
    const show = (more = {}) => engSection(loadPanel()(adminState({ strata: { ...strata, ...more }, externalConfigured: true })), 'strata');
    const calm = show();
    assert.ok(/<select id="stctx">/.test(calm) && /<option value="32768" selected>32k tokens<\/option>/.test(calm), 'the menu, on what it serves with');
    for (const w of ['8k', '16k', '64k', '128k', '256k', '512k']) assert.ok(calm.includes(`>${w} tokens</option>`), w);
    assert.ok(calm.includes('>1M tokens, all this model can read</option>'));
    assert.ok(calm.includes('2 full contexts of 32k: about <b>0.9 GB</b> of the graphics card and <b>1.0 GB</b> of the computer\'s memory') && !calm.includes('warnline'), calm.slice(calm.indexOf('2 full'), calm.indexOf('2 full') + 300));
    const big = show({ contextLength: 262144, parallel: 4 });
    assert.ok(big.includes('about <b>14 GB</b>') && big.includes('Together, more than this card holds beside the model') && big.includes('5.5 GB of its 12'), 'the card, for everybody');
    assert.ok(big.includes('keeps about 8.0 GB of conversations'), 'the ordinary memory');
    const small = { ...ROOM, vramGb: 8, ramGb: 128 }; const quick = (more) => show({ room: small, ...more }).includes('<b>one person at once</b> is much faster');
    assert.deepEqual([quick({ contextLength: 131072, parallel: 2 }), quick({ contextLength: 131072, parallel: 1 }), quick({ contextLength: 32768, parallel: 2 }), big.includes('is much faster')], [true, false, false, false], 'said where it was measured: a small card, a long context, more than one');
    const huge = show({ contextLength: 1048576, parallel: 1, room: small });
    assert.ok(huge.includes('A full context of 1M: about <b>14 GB</b>') && huge.includes('One context alone is more than this card holds') && !huge.includes('Together') && !huge.includes('set aside from the start'), 'the card, for one');
    assert.ok(show({ contextLength: 100000 }).includes('<option value="100000" selected>'), 'a size written in the file is in the menu');
    assert.ok(!loadPanel()(adminState({ backend: { engine: 'external', alias: 'assistant', model: 'Qwen4 35B-A3B · Strata', contextLength: 131072, contextPerSlot: 131072, slots: 2, baseUrl: 'http://127.0.0.1:8782/v1' }, strata: { ...strata, contextLength: 131072, running: true }, externalConfigured: true })).includes('the only window'), 'no line says that one size only was tried');
    // The one thing a person can do about it is up to them: a change turns Apply on, whatever it would take.
    const src = fs.readFileSync(path.join(__dirname, '..', 'src', 'admin', 'index.html'), 'utf8');
    assert.ok(/data-strata="settings"\$\{changed && !jobRunning \? '' : ' disabled'\}/.test(src), 'Apply waits for a change and for nothing else');
    assert.ok(src.includes("for (const id of ['#stctx', '#stseats', '#stvis', '#stleave'])") && src.includes("strataEdit = { contextLength: Number(app.querySelector('#stctx').value)"), 'the menu is read');
});

test('panel: Strata, leave room for other programs. What it costs is said before Apply, as an estimate and with no speed promised; past the most, the most is said; once applied, what is asked and what is really free', () => {
    const s = require('../src/strata'); const forWhom = s.FOR_WHOM; const on = { embed: { ...defaultConfig().embed, enabled: true }, ocr: { ...defaultConfig().ocr, enabled: true } };
    const backend = { engine: 'external', alias: 'assistant', model: 'Qwen4 35B-A3B · Strata', contextLength: 32768, contextPerSlot: 32768, slots: 2, slotsVerified: false, baseUrl: 'http://127.0.0.1:8782/v1' };
    // One state, and what the person types in it (the section's own fields), as the 5 s rebuild draws it.
    const show = ({ gb = 16, plugins = on, room = true, kept, gpu = null, up = false, ...ext } = {}, typed = null) => {
        const c = roomFarm(ext, plugins); const t = { port: 8782, dir: 'C:\\lol\\strata', forWhom, starting: false, running: up, why: null, contextLength: c.external.contextLength, parallel: c.external.parallel, maxSeats: 8, vision: true, windows: s.WINDOWS,
            room: room ? { ...s.ROOM, vramGb: gb, ramGb: 126 } : null, leave: s.leaveView(c, roomGpu(gb)), models: stModels({ [room ? 'qwen4-35b-a3b' : 'mistral-5-nano']: { current: true, onDisk: true } }) };
        const st = adminState({ strata: t, externalConfigured: true, ...(up ? { backend } : {}), ...(gpu ? { health: { ...adminState().health, gpu } } : {}) });
        const panel = loadPanel(); panel(st); if (typed) panel.strataType({ contextLength: t.contextLength, parallel: t.parallel, vision: true, leaveGb: t.leave.asked, ...typed });
        return engSection(panel(st), 'strata').replace(/&#39;/g, "'");
    };
    const none = show();
    assert.ok(/<label>Leave room for other programs <input id="stleave" type="number" min="0" max="8" value="0"> GB<\/label>/.test(none), 'the setting');
    assert.ok(none.includes('Nothing is kept for them now: Qwen4 35B-A3B keeps about <b>14.8 GB</b> of this card\'s 16 (estimated). Blender, Unreal or Twinmotion on this computer need some of it: up to 8 GB here.') && !none.includes('left for other programs'), none.slice(none.indexOf('stleave'), none.indexOf('stleave') + 500));
    // A card with room for document reading's model leaves it its 9 GB, asked or not: the same share as the start's, in the words and in the room for the conversations.
    assert.ok(show({ gb: 24 }).includes('Nothing is kept for them now: Qwen4 35B-A3B keeps about <b>12.2 GB</b> of this card\'s 24, and the farm\'s plugins 9 (estimated).'), show({ gb: 24 }).slice(show({ gb: 24 }).indexOf('Nothing is'), show({ gb: 24 }).indexOf('Nothing is') + 200));
    assert.ok(show({ gb: 24, plugins: {} }).includes('keeps about <b>21.2 GB</b> of this card\'s 24 (estimated).'));
    const four = show({}, { leaveGb: 4 });
    assert.ok(four.includes('<b>4 GB left for other programs:</b> Qwen4 35B-A3B keeps about <b>9.3 GB</b> of this card\'s 16, and the farm\'s plugins 1.5 (estimated). It answers more slowly: more of it then works from the computer\'s memory.'), four.slice(four.indexOf('4 GB left'), four.indexOf('4 GB left') + 500));
    assert.ok(four.includes('Scanned pages are read without the card, slowly.') && !four.includes('Document search then') && /data-strata="settings">Apply/.test(four) && !/\d+ tokens a second/.test(four.slice(four.indexOf('stleave'))), 'what else changes; no speed');
    assert.ok(!four.includes('warnline'), 'two contexts of 32k still fit');
    const seven = show({}, { leaveGb: 7 }); assert.ok(seven.includes('Document search then works on the processor: adding documents takes longer.') && seven.includes('keeps about <b>7.8 GB</b> of this card\'s 16 (estimated).'));
    assert.ok(show({ gb: 24 }, { leaveGb: 2 }).includes('Pictures are then read by the processor, more slowly.'));
    // The context they set: whether it still fits, and the longest that does (the owner's own: 512k for one person).
    const long = { contextLength: 524288, parallel: 1 };
    assert.ok(!show(long).includes('warnline'), 'on the whole card it fits');
    const tight = show(long, { leaveGb: 4 });
    assert.ok(tight.includes('<b>One context alone is more than this card holds beside the model</b> (4.0 GB of its 16, with 4 left for other programs)') && tight.includes('The longest that fits there is 256k.') && /data-strata="settings">Apply/.test(tight), tight.slice(tight.indexOf('One context'), tight.indexOf('One context') + 400));
    assert.ok(show({ contextLength: 131072, parallel: 2 }, { leaveGb: 6 }).includes('<b>Together, more than this card holds beside the model</b> (2.0 GB of its 16, with 6 left for other programs)'));
    assert.ok(show({ contextLength: 131072, parallel: 2 }, { leaveGb: 6 }).includes('<b>one person at once</b> is much faster'), 'as on a card that small');
    // More asked than the card gives (the operator types it): what is said of the context stays, for the most it can leave.
    const past = show(long, { leaveGb: 12 }); assert.ok(past.includes('<b>8 GB is the most this card can leave:</b>') && past.includes('<b>One context alone is more than this card holds beside the model</b>'), past.slice(past.indexOf('stleave'), past.indexOf('stleave') + 900));
    assert.ok(show(long).includes('With a context this long, Strata takes up to the whole card while it reads a long text.') && !none.includes('up to the whole card'));
    assert.ok(!show({ room: false }, { leaveGb: 4 }).includes('Not tried'), 'Nano was run with a room (2027-01-02)');
    const many = show({ parallel: 8 }, { leaveGb: 6 }); assert.ok(many.includes('<b>More than 4 people at once is too many for what is left of the card:</b>') && many.includes('about 1.5 GB of the room you leave') && !show({ parallel: 8 }, { leaveGb: 4 }).includes('More than 4 people'));
    // Past the most: what the most is. A card with nothing to give says so.
    const over = show({}, { leaveGb: 12 }); assert.ok(over.includes('<b>8 GB is the most this card can leave:</b> the model needs the rest to start.') && !over.includes('12 GB left'), over.slice(over.indexOf('stleave'), over.indexOf('stleave') + 400));
    const poor = show({ gb: 8, plugins: {} }); assert.ok(poor.includes('This card has none to give: the model needs all of it to start.') && /id="stleave" type="number" min="0" max="0"/.test(poor));
    // Another model: the same words (the three were run with a room, 2027-01-02).
    const nano = show({ room: false }, { leaveGb: 4 }); assert.ok(nano.includes('Mistral 5 Nano keeps about <b>9.3 GB</b>'));
    // Applied: what was asked, what is free, and when the card can no longer give it all.
    const live = show({ leaveGb: 4, up: true, gpu: { vramUsedGb: 10.8, vramTotalGb: 16 } });
    assert.ok(live.includes('Asked: <b>4 GB</b>. Free on the card now: <b>5.2 GB</b>. What programs already open hold, Windows\' own display too, is no longer in it.'), live.slice(live.indexOf('Asked'), live.indexOf('Asked') + 300));
    assert.ok(!show({ leaveGb: 4, up: true }).includes('Free on the card now') && !show({ up: true, gpu: { vramUsedGb: 14.3, vramTotalGb: 16 } }).includes('Asked:') && !show({ leaveGb: 4, gpu: { vramUsedGb: 1, vramTotalGb: 16 } }).includes('Free on the card now'), 'not read, not asked, not serving: not said');
    assert.ok(show({ gb: 24, leaveGb: 8, plugins: { svg: { ...defaultConfig().svg, enabled: true } } }).includes('You asked for 8 GB. With the plugins that are on, this card can leave 6: that is what Strata leaves.'));
    const src = fs.readFileSync(path.join(__dirname, '..', 'src', 'admin', 'index.html'), 'utf8');
    assert.ok(src.includes("leaveGb: Number(app.querySelector('#stleave').value)"), 'the field is read');
});

// ---- Three presets to get a farm started (docs/plans/STARTING_PRESETS_PLAN.md, approved by the owner 2026-12-31; src/starts.js) ----
const GS = require('../src/starts');
const stHw = (gpu, vramGb, ramGb, computeCap, more = {}) => ({ gpu, vramGb, ramGb, computeCap, unified: false, driver: '595.10', platform: 'win32', arch: 'x64', ...more });
const GS_HW = {
    pro6000: stHw('NVIDIA RTX PRO 6000 Blackwell Workstation Edition', 96, 191, '12.0'),
    spark: stHw('NVIDIA GB10', 119, 119, '12.1', { unified: true, platform: 'linux', arch: 'arm64' }),
    rtx5090: stHw('NVIDIA GeForce RTX 5090', 32, 64, '12.0'),
    rtx5080: stHw('NVIDIA GeForce RTX 5080', 16, 64, '12.0'),
    rtx4070: stHw('NVIDIA GeForce RTX 4070', 12, 64, '8.9'),
    rtx3070: stHw('NVIDIA GeForce RTX 3070', 8, 64, '8.6'),
    small: stHw('NVIDIA GeForce RTX 4060 Ti', 16, 32, '8.9'),
    a6000: stHw('NVIDIA RTX A6000', 48, 128, '8.6', { platform: 'linux' }),
    mac: stHw('Unknown GPU', 0, 32, null, { platform: 'darwin', arch: 'arm64' }),
    macBig: stHw('Unknown GPU', 0, 96, null, { platform: 'darwin', arch: 'arm64' }),
};
const stEngines = (hw, o) => GS.STARTS.map((s) => GS.startOf(s, hw, o).engine);

test('starts: the engine for each kind of computer. Basalt on a Blackwell card the model fits in, else Strata, else Ollama; another model never, a reason instead', () => {
    assert.deepEqual(GS.STARTS.map((s) => [s.id, s.label, s.name]), [['general', 'General', 'Mistral 5 Nano'], ['code', 'Code', 'Muse Glimmer 1.5 30B'], ['fast', 'Fast', 'Qwen4 35B-A3B']], 'the owner\'s three, in this order');
    const engines = Object.fromEntries(Object.entries(GS_HW).map(([k, hw]) => [k, stEngines(hw)]));
    assert.deepEqual(engines, {
        pro6000: ['basalt', 'basalt', 'basalt'], spark: ['basalt', 'basalt', 'basalt'], rtx5090: ['strata', 'basalt', 'basalt'],
        rtx5080: ['strata', 'strata', 'strata'], rtx4070: ['strata', 'strata', 'strata'], rtx3070: ['strata', null, 'strata'], small: [null, 'strata', null],
        a6000: [null, null, 'ollama'], mac: [null, null, null], macBig: [null, null, 'ollama'],
    });
    for (const [k, hw] of Object.entries(GS_HW)) for (const s of GS.STARTS) { const r = GS.startOf(s, hw); assert.equal(!!r.engine, !r.why, `${k} ${s.id}: an engine or a reason`); }
    const why = (k, id, o) => GS.startOf(GS.STARTS.find((s) => s.id === id), typeof k === 'string' ? GS_HW[k] : k, o).why;
    // Basalt can keep a part of Nano in the computer's memory (its own page): not measured here, never "does not fit".
    const linux = (k) => ({ ...GS_HW[k], platform: 'linux' });
    assert.match(why(linux('rtx5090'), 'general'), /^Not tried on a card this size: Mistral 5 Nano wants about 59 GB of graphics memory, and this card has 32\. Basalt can keep a part of it .* nobody has measured that here\.$/);
    // Glimmer is whole on the card or not at all: there the sum says no.
    assert.match(why(linux('rtx5080'), 'code'), /does not fit on this card: it takes about 19 GB/);
    const pro4000 = stHw('NVIDIA RTX PRO 4000 Blackwell', 24, 64, '12.0');
    assert.match(why({ ...pro4000, platform: 'linux' }, 'code'), /does not fit beside the farm's plugins: .* they keep 12 of this card's 24\. Turn some off/);
    assert.deepEqual([stEngines(pro4000)[1], stEngines(pro4000, { reserveGib: 2.5 })[1]], ['strata', 'basalt'], 'Strata runs it there, Basalt once document reading is off');
    assert.match(why({ ...linux('pro6000'), ramGb: 32 }, 'general'), /^Not tried with so little memory: Mistral 5 Nano wants a computer with 64 GB/);
    assert.equal(why({ ...GS_HW.pro6000, ramGb: 63 }, 'general'), null, 'a computer sold with 64 GB');
    assert.match(why('a6000', 'general'), /^Not on this computer yet: Mistral 5 Nano runs with Basalt, which needs an NVIDIA Blackwell card \(.*\), or with Strata, tried on Windows with an NVIDIA card only\.$/);
    assert.match(why('mac', 'code'), /^Not on this computer yet: Muse Glimmer/);
    // Strata's own conditions: its memory, its card, its driver. A model that was too slow to be used is refused with its figure, and what to do.
    assert.match(why('small', 'general'), /^Mistral 5 Nano needs a computer with 64 GB of memory/);
    assert.match(why('rtx3070', 'code'), /^Too slow on this card: Muse Glimmer 1\.5 30B wants 12 GB of graphics memory or more, and this card has 8\. On a big card held to 8 GB, a short question took 37 seconds\.$/);
    const held = (k, leaveGb, plugins) => why(k, 'code', { taken: { leaveGb, plugins } });
    assert.deepEqual([held('rtx5080', 4, 1.5), held('rtx5080', 0, 1.5), held('rtx4070', 0, 1.5), held(pro4000, 0, 10.5)], [null, null, null, null], 'the sizes it was measured at, document search let pass');
    assert.match(held('rtx5080', 6, 1.5), /^Too slow with the 6 GB of this card that you leave to other programs: .* wants 12 or more for itself\. .* 37 seconds\. Leave less, in Strata's settings\.$/);
    assert.match(held('rtx4070', 0, 3.5), /^Too slow beside the farm's plugins: they keep 4 of this card's 12 GB, .* Turn some off, then look here again\.$/);
    assert.equal(why('rtx5080', 'general', { taken: { leaveGb: 6, plugins: 1.5 } }), null, 'Nano was measured down to 8 GB');
    assert.match(why({ ...GS_HW.rtx4070, ramGb: 32 }, 'fast'), /needs a computer with 64 GB of memory/, 'Strata\'s own reason');
    assert.match(why('mac', 'fast'), /^This computer has 32 GB of memory: Qwen4 35B-A3B wants 72 GB/);
    // An engine already set up that has the model keeps it: a 16 GB Blackwell with Basalt from its own section, a 5090 on Strata.
    assert.deepEqual(stEngines(GS_HW.rtx5080, { here: { engine: 'basalt', has: ['qwen4-35b-a3b'] } }), ['strata', 'strata', 'basalt']);
    assert.deepEqual(stEngines(GS_HW.rtx5090, { here: { engine: 'strata', has: ['qwen4-35b-a3b'] } }), ['strata', 'basalt', 'strata']);
    // Strata there for Glimmer, on a computer too small for Qwen4: a reason, never a press that cannot end well.
    assert.match(why({ ...GS_HW.rtx4070, ramGb: 32 }, 'fast', { here: { engine: 'strata', has: [] } }), /needs a computer with 64 GB of memory/);
    assert.deepEqual(Object.entries(GS_HW).filter(([, hw]) => GS.anyStart(hw)).map(([k]) => k), ['pro6000', 'spark', 'rtx5090', 'rtx5080', 'rtx4070', 'rtx3070'], 'where the first setup leaves the big model to Get started: not for Code alone, on a computer of 32 GB');
    // Every pack says what memory it takes, and who says so.
    for (const m of GS.STARTS.map((s) => s.model)) for (const p of m.packs) assert.ok(p.memory.cardGb > 0 && typeof p.memory.spills === 'boolean' && p.memory.source.length > 40, p.id);
    // No installed package: the Farm app asks before anything is installed.
    const src = ['starts', 'basalt', 'basaltSetup', 'strata', 'firstModel', 'proc', 'capacity/scenarios'].map((f) => fs.readFileSync(path.join(__dirname, '..', 'src', `${f}.js`), 'utf8')).join('\n');
    for (const [, m] of src.matchAll(/require\('([^']+)'\)/g)) assert.ok(/^\.{1,2}\//.test(m) || require('module').builtinModules.includes(m), `starts.js and what it needs: ${m}`);
});

test('starts: how many people, only what was measured on this very card; the class is sent to Fast; the time a download takes', () => {
    const people = (k, id, o) => { const s = GS.STARTS.find((x) => x.id === id); const p = GS.peopleOf(s, GS.startOf(s, GS_HW[k]).engine, GS_HW[k], o); return [p.people, p.note]; };
    assert.deepEqual(people('pro6000', 'general'), ['For 32 people once a session is under way, 16 when everyone starts together.', 'Slower than Fast, which is the one for a class of 30 that starts together.']);
    assert.deepEqual(people('pro6000', 'code')[0], 'For 48 people once a session is under way, 16 when everyone starts together.');
    assert.deepEqual(people('pro6000', 'fast'), ['For 48 people once a session is under way, 32 when everyone starts together.', null]);
    assert.deepEqual(people('spark', 'general'), ['For 4 people once a session is under way, 2 when everyone starts together.', 'Slower than Fast, which is the one for a class.']);
    assert.deepEqual(people('spark', 'code')[0], 'For 1 or 2 people.');
    assert.deepEqual(people('spark', 'fast'), ['For 16 people once a session is under way, 8 when everyone starts together.', null]);
    for (const id of ['code', 'fast']) assert.deepEqual(people('rtx5090', id), ['Not measured on this card: we cannot say for how many people.', null], 'no number of another card');
    // With Strata: the speed, on what it was measured, and Fast's beside it.
    const few = 'For a few people: they share its speed.';
    assert.deepEqual(people('rtx4070', 'fast'), [few, 'One person: 151 to 180 tokens a second on a big card held to 12 GB, no plugin on it. A real one may be slower.']);
    assert.deepEqual(people('rtx5080', 'fast'), [few, 'One person: 186 to 241 tokens a second on a big card held to 16 GB, no plugin on it, about 120 on a real one, an RTX 4080 SUPER.']);
    assert.deepEqual(people('rtx5090', 'general', { taken: { plugins: 1.5 } }), [few, 'One person: 67 to 84 tokens a second on a big card held to 24 GB, no plugin on it. A real one may be slower. Fast is quicker: 186 to 241 on 16 GB.']);
    assert.match(people('rtx5090', 'general', { taken: { plugins: 10.5 } })[1], /^One person: 68 to 82 tokens a second on a big card held to 16 GB/, 'document reading beside it: the size below, never the one above');
    assert.equal(people('rtx3070', 'general')[1], 'One person: 15 to 30 tokens a second on a big card held to 8 GB, no plugin on it. A real one may be slower. A page of new text waits 5 seconds for a first word, a picture takes about 30. Fast is quicker: 56 to 61.');
    assert.equal(people('rtx5080', 'code', { taken: { leaveGb: 4, plugins: 1.5 } })[1], 'One person: 34 tokens a second on a big card held to 12 GB, no plugin on it. A real one may be slower. A page of new text waits 7 seconds for a first word. Fast is quicker: 151 to 180.');
    assert.equal(people('small', 'code')[1], 'One person: 39 tokens a second on a big card held to 16 GB, no plugin on it. A real one may be slower.', 'Fast cannot run on 32 GB of memory: not compared with it');
    // Between two sizes: the one below. The room left to others counts, whatever the plugins let pass.
    const pc = (vramGb, id, taken) => GS.peopleOf(GS.STARTS.find((s) => s.id === id), 'strata', { ...GS_HW.rtx4070, vramGb }, { taken }).note;
    assert.match(pc(10, 'general', { plugins: 0 }), /held to 8 GB/); assert.match(pc(11, 'fast', { plugins: 1.5 }), /held to 8 GB/);
    assert.match(pc(16, 'fast', { leaveGb: 2, plugins: 0 }), /held to 12 GB/); assert.match(pc(24, 'code', { leaveGb: 0, plugins: 1.5 }), /held to 24 GB/); assert.match(pc(24, 'code', { leaveGb: 0, plugins: 10.5 }), /held to 12 GB/);
    assert.match(GS.startOf(GS.STARTS[1], { ...GS_HW.rtx4070, vramGb: 10 }).why, /wants 12 GB of graphics memory or more, and this card has 10\./);
    // Its files are there, and the card has become too small for it: said, not hidden.
    assert.deepEqual(GS.peopleOf(GS.STARTS[1], 'strata', GS_HW.rtx3070), { people: few, note: 'On a big card held to 8 GB, a short question took 37 seconds.' });
    // The figures are those of RESULTS, and the models' own words in Strata's section say the same.
    const strataLib = require('../src/strata').LIBRARY; const blockFor = (i) => require('../src/strata').blockFor({ vramGb: 24 }, 'r', strataLib[i]);
    assert.deepEqual([0, 1, 2].map((i) => blockFor(i).parallel), [4, 4, 2], 'Glimmer starts for two people: set for four, one alone had 7 to 10 tokens a second where the card is short');
    for (const m of strataLib) assert.deepEqual(m.speeds.map((x) => x.gb), [...m.speeds.map((x) => x.gb)].sort((a, b) => b - a), `${m.id}: the largest first`);
    for (const t of ['67 to 84', '29 to 41', '15 to 30']) assert.ok(strataLib[1].about.includes(t) && strataLib[1].speeds.some((x) => x.tok === t), t);
    assert.match(people('a6000', 'fast', { ollamaPeople: 3 })[0], /Ollama answers 3 at a time/);
    assert.match(GS.classHint(GS_HW.a6000), /take Balanced under By use: it serves with vLLM/);
    for (const k of ['pro6000', 'spark', 'rtx4070', 'mac']) assert.equal(GS.classHint(GS_HW[k]), null, k);
    assert.deepEqual([59214119810, 19307681408, 3.6e9, 1e6].map(GS.downloadTime), ['about 2 h 45 min', 'about 54 minutes', 'about 10 minutes', 'about 2 minutes']);
});

// A stand-in farm for makeStarts: its card, what it serves, who is connected, what its setups and switches answer.
function startFarm(over = {}) {
    const { makeJobs } = require('../src/commands/up');
    const f = {
        hw: GS_HW.pro6000, here: null, people: 0, now: { engine: 'ollama', model: 'gemma4:e4b', up: true, text: 'gemma4:e4b' }, onDisk: false, free: 500e9, blocked: null, taken: { leaveGb: 0, plugins: 1.5 }, also: [], update: false,
        did: [], recorded: null, prepared: { ok: true }, served: { ok: true }, whilePreparing: () => {}, ...over,
    };
    f.jobs = makeJobs({ logger: { ok() {}, err() {}, step() {}, warn() {} } });
    f.ops = GS.makeStarts({
        jobs: f.jobs, hw: () => f.hw, here: () => f.here, reserveGib: () => 11.5, ollamaPeople: () => 2, people: () => f.people, serving: () => f.now, blocked: () => f.blocked, taken: () => f.taken, also: () => f.also,
        files: (engine, m) => ({ dir: 'D:/lol', bytes: f.onDisk ? 0 : 62e9, disk: f.onDisk ? 0 : 63e9, done: f.onDisk, setUp: !f.onDisk && engine !== 'ollama' && !f.update, update: f.update }),
        free: async () => f.free, keepFree: 10e9, refresh: async () => {},
        prepare: async (engine, m) => { f.did.push(`get ${m.id} for ${engine}`); await f.whilePreparing(); if (f.prepared.ok) f.onDisk = true; return f.prepared; },
        serve: async (engine, m) => { f.did.push(`serve ${m.id} with ${engine}`); if (f.served.ok) f.now = { engine, model: m.id, up: true, text: m.name }; return f.served; },
        stored: () => f.recorded, record: (r) => { f.recorded = r; return null; },
    });
    f.settled = async () => { for (let i = 0; i < 200; i++) { const [j, d] = [f.jobs.jobView(), f.jobs.downloadView()]; if ((!j || j.done) && (!d || d.done)) return; await new Promise((r) => setTimeout(r, 5)); } throw new Error('a job never ended'); };
    f.of = (id) => f.ops.view().starts.find((x) => x.id === id);
    return f;
}

test('starts: Apply downloads while the farm serves, then switches by itself only when nobody is connected; else it is ready and Switch now does it', async () => {
    let f = startFarm();
    let d = await f.ops.dryRun('general');
    assert.deepEqual([d.ok, d.refusal, d.connected], [true, null, 0]);
    assert.match(d.changes[0], /^Downloads Mistral 5 Nano and Basalt, the engine that runs it: 62 GB into D:\/lol, each file checked\. .* about 2 h 45 min\. The farm keeps serving meanwhile\.$/);
    assert.match(d.changes[1], /^Then the farm serves Mistral 5 Nano with Basalt, in place of gemma4:e4b\. Nobody can chat for a minute or two/);
    assert.match(d.terms, /preview/i, 'the licence\'s limit, before the download');
    assert.match(d.when, /switches by itself if nobody is connected\. Otherwise it waits/);
    assert.deepEqual(f.did, [], 'the review changes nothing');
    let r = await f.ops.apply('general');
    assert.ok(r.started && r.download.about === 'start:general', 'in the download slot: the farm is not busy');
    await f.settled();
    assert.deepEqual(f.did, ['get mistral-5-nano for basalt', 'serve mistral-5-nano with basalt']);
    assert.deepEqual(f.recorded, { id: 'general', engine: 'basalt' });
    assert.deepEqual([f.of('general').current, f.of('general').chosen, f.of('general').ready], [true, true, false]);
    assert.equal((await f.ops.apply('general')).already, true);

    // Somebody opens the client during the download: nothing switches, whatever comes after.
    f = startFarm({ whilePreparing: () => { f.people = 2; } });
    r = await f.ops.apply('fast');
    await f.settled();
    assert.deepEqual(f.did, ['get qwen4-35b-a3b for basalt']);
    assert.match(f.jobs.downloadView().message, /^Fast is ready \(Qwen4 35B-A3B\)\. 2 people are connected: press Switch now/);
    assert.deepEqual([f.of('fast').ready, f.of('fast').connected, f.of('general').ready, f.now.model], [true, 2, false, 'gemma4:e4b']);
    f.people = 0;
    await new Promise((z) => setTimeout(z, 30));
    assert.equal(f.did.length, 1, 'and not by itself once they leave: a person decides');
    f.people = 1;
    assert.equal((await f.ops.switchNow('general')).ok, false, 'only the one that is ready');
    assert.ok((await f.ops.switchNow('fast')).started);
    await f.settled();
    assert.deepEqual([f.now.model, f.of('fast').ready, f.recorded.id], ['qwen4-35b-a3b', false, 'fast'], 'Switch now switches with somebody there: they were told');

    // Already on the disk: at once when nobody is there, else it waits.
    f = startFarm({ onDisk: true, people: 1 });
    r = await f.ops.apply('code');
    assert.match(r.message, /^Code is ready \(Muse Glimmer 1\.5 30B\)\. 1 person is connected: press Switch now/);
    f.people = 0;
    assert.match((await f.ops.apply('code')).message, /Nobody is connected: the farm switches to it now/);
    await f.settled();
    assert.deepEqual(f.did, ['serve muse-glimmer-1.5-30b with basalt']);

    // With Strata, on a card that is not a Blackwell: the same press. What else changes is said, and an older Strata brought up to date.
    f = startFarm({ hw: GS_HW.rtx4070, also: ['Strata goes on leaving 4 GB of the card to other programs.'] });
    d = await f.ops.dryRun('general');
    assert.match(d.changes[0], /^Downloads Mistral 5 Nano and Strata, the engine that runs it: 62 GB/);
    assert.deepEqual(d.changes.slice(1), ['Then the farm serves Mistral 5 Nano with Strata, in place of gemma4:e4b. Nobody can chat for a minute or two while it starts.', 'Strata goes on leaving 4 GB of the card to other programs.', 'The plugins and their settings stay as they are.']);
    assert.equal(f.of('code').what, 'LOL Vibe\'s agent, for a person or two.', 'not a coding lab');
    await f.ops.apply('general'); await f.settled();
    assert.deepEqual([f.did, f.recorded], [['get mistral-5-nano for strata', 'serve mistral-5-nano with strata'], { id: 'general', engine: 'strata' }]);
    f = startFarm({ hw: GS_HW.rtx4070, update: true });
    assert.match((await f.ops.dryRun('code')).changes[0], /^Downloads Muse Glimmer 1\.5 30B, and brings Strata up to date: 62 GB/);
    // One place for Basalt and Strata: a card where Basalt runs the two others is told so before Strata takes it.
    f = startFarm({ hw: GS_HW.rtx5090 });
    assert.match((await f.ops.dryRun('general')).changes.at(-1), /^Basalt and Strata use the same place on a farm\. This card can run Code and Fast with Basalt, for more people: to have that later, press Remove Strata/);
    assert.ok(!(await f.ops.dryRun('fast')).changes.join(' ').includes('the same place'));
    f = startFarm({ here: { engine: 'strata', has: GS.STARTS.map((s) => s.model.id) } });
    assert.match((await f.ops.dryRun('general')).changes.at(-1), /This card can run General, Code and Fast with Basalt, for more people/, 'Strata chosen in its own section, on a card that Basalt fits');

    // Its model, but the engine stopped: started again, whoever waits for it.
    f = startFarm({ onDisk: true, people: 3, now: { engine: 'basalt', model: 'qwen4-35b-a3b', up: false, text: 'Qwen4 35B-A3B' } });
    assert.match((await f.ops.dryRun('fast')).changes.join(' '), /^Starts Qwen4 35B-A3B again\./);
    assert.ok((await f.ops.apply('fast')).started);
    await f.settled();
    assert.equal(f.now.up, true);
});

test('starts: refused, failed or not starting, each leaves the farm as it was and says why', async () => {
    const same = (f, why) => { assert.equal(f.now.model, 'gemma4:e4b', why); assert.equal(f.recorded, null, why); };
    // Refused before anything: no room, a licence place taken, a model with no engine here.
    let f = startFarm({ free: 70e9 });
    let r = await f.ops.apply('general');
    assert.match(r.error, /^Not enough room on the disk: this takes 63 GB in D:\/lol, 70 GB are free, and the farm leaves 10 GB free\./);
    assert.equal((await f.ops.dryRun('general')).refusal, r.error, 'and the review says it first');
    f.free = 74e9; assert.equal((await f.ops.dryRun('general')).refusal, null);
    f.blocked = 'This farm has Strata.'; assert.equal((await f.ops.apply('general')).error, 'This farm has Strata.');
    assert.equal(f.of('general').why, 'This farm has Strata.');
    f = startFarm({ hw: GS_HW.rtx3070 });
    assert.match((await f.ops.apply('code')).error, /^Too slow on this card: .* 37 seconds\.$/);
    assert.deepEqual(f.did, []); same(f, 'refused');
    assert.equal((await f.ops.apply('balanced')).ok, false);
    // The download fails.
    f = startFarm({ prepared: { ok: false, error: 'its checksum differs' } });
    await f.ops.apply('general'); await f.settled();
    assert.deepEqual([f.jobs.downloadView().ok, f.jobs.downloadView().error], [false, 'its checksum differs']);
    assert.equal(f.did.length, 1); same(f, 'a failed download'); assert.equal(f.of('general').ready, false);
    // It does not start: the engine's own switch went back (up.js); the start is not tried again by itself.
    f = startFarm({ served: { ok: false, error: 'Basalt did not become ready: no memory. The previous settings are back and Basalt serves with them.' } });
    await f.ops.apply('general'); await f.settled();
    assert.equal(f.jobs.jobView().error, 'Mistral 5 Nano is not serving. Basalt did not become ready: no memory. The previous settings are back and Basalt serves with them.');
    same(f, 'a model that does not start'); assert.equal(f.of('general').ready, false);
    // The files went away between Ready and Switch now.
    f = startFarm({ onDisk: true, people: 1 });
    await f.ops.apply('fast'); f.onDisk = false;
    assert.match((await f.ops.switchNow('fast')).error, /not on the disk any more/);
    same(f, 'gone');
});

test('panel: Get started comes first, three models side by side: in use, grey with the reason, Ready with who is connected and Switch now; the four presets are By use', () => {
    const render = loadPanel();
    const view = (over) => { const f = startFarm(over); return f.ops.view(); };
    const card = (html) => html.slice(html.indexOf('id="starts"'), html.indexOf('id="presets"') > 0 ? html.indexOf('id="presets"') : undefined);
    const tile = (html, label) => card(html).split('class="startx').find((t) => t.includes(`class="mname">${label}`));
    const html = render(adminState({ starts: view({ hw: GS_HW.rtx3070 }), presets: { status: { id: 'balanced', label: 'Balanced', changed: [] }, presets: [] } }));
    assert.ok(html.indexOf('id="starts"') > 0 && html.indexOf('id="starts"') < html.indexOf('id="presets"'), 'above the presets');
    assert.ok(/id="presets"><h2>By use<\/h2>/.test(html));
    assert.deepEqual(['General', 'Code', 'Fast'].map((l) => card(html).indexOf(`class="mname">${l}`) > 0), [true, true, true]);
    assert.ok(/^ off"/.test(tile(html, 'Code')) && tile(html, 'Code').includes('a short question took 37 seconds') && /data-startlook="code" disabled/.test(html), 'grey, its reason, no button to press');
    assert.ok(tile(html, 'General').includes('One person: 15 to 30 tokens a second on a big card held to 8 GB') && tile(html, 'General').includes('With Strata.') && /data-startlook="general" aria-expanded="false">Review…/.test(html), 'General with its real speed, and Fast\'s beside it');
    assert.ok(tile(html, 'Fast').includes('For a few people: they share its speed.') && tile(html, 'Fast').includes('With Strata. Downloads 62 GB.') && !/very long documents|most people/.test(tile(html, 'Fast')), 'Strata is not given Basalt\'s crowd');
    assert.ok(/data-startlook="fast" aria-expanded="false">Review…/.test(html));
    // In use, and nothing to press; its engine down: Start again.
    const now = { engine: 'basalt', model: 'mistral-5-nano', up: true, text: 'Mistral 5 Nano' };
    const used = render(adminState({ starts: view({ onDisk: true, now }) }));
    assert.ok(tile(used, 'General').includes('in use') && !/<button/.test(tile(used, 'General')) && card(used).includes('This farm runs <b>General</b>.'));
    assert.ok(/data-startgo="general">Start again/.test(render(adminState({ starts: view({ onDisk: true, now: { ...now, up: false } }) }))));
    // Ready.
    const starts = view({ onDisk: true, now }); Object.assign(starts.starts[2], { ready: true, connected: 2 });
    const ready = render(adminState({ starts }));
    assert.ok(tile(ready, 'Fast').includes('2 people are connected.') && /data-startnow="fast">Switch now/.test(ready));
    assert.ok(/data-startnow="fast" disabled/.test(render(adminState({ starts, job: { label: 'x', done: false } }))), 'not during another job');
    // The line of the download that ended says to press it: gone once the start is not waiting.
    const ended = { kind: 'start', about: 'start:fast', label: 'Getting Fast ready', message: 'press Switch now', done: true, ok: true, finishedAt: Date.now() };
    assert.ok(render(adminState({ starts, download: ended })).includes('press Switch now'));
    assert.ok(!render(adminState({ starts: view({ onDisk: true, now }), download: ended })).includes('press Switch now'), 'switched since');
    assert.ok(render(adminState({ starts: view(), download: { ...ended, ok: false, error: 'No room left' } })).includes('No room left'), 'a failure stays');
    // Its download on the bar: no second press; and vLLM's section does not open for it.
    const getting = render(adminState({ starts: view(), download: { kind: 'start', about: 'start:code', label: 'Getting Code ready', done: false } }));
    assert.ok(tile(getting, 'Code').includes('<button disabled>Downloading…</button>') && !engIsOpen(getting, 'vllm'));
    assert.ok(card(render(adminState({ starts: view({ hw: GS_HW.a6000 }) }))).includes('take Balanced under By use'), 'a class on a big card that is not a Blackwell');
    assert.ok(!render(adminState()).includes('id="starts"'), 'a farm that does not say: nothing');
});

// --- however the farm ends, its engine ends with it (2026-12-31) --------------------------------------------------------
// A real `lol up` on stand-ins (fake-farm.js). Basalt is the engine: it holds up to 60 GB, so one left behind keeps the
// next start from loading. On Windows Node ends the programs it started when it is killed; on Linux nothing does.
async function endsWith(body, engine) {
    const { fakeFarm } = require('./fake-farm');
    const f = await fakeFarm(engine);
    if (!f) return 'skip';
    const { isAlive } = require('../src/proc');
    const started = [];
    const until = async (what, fn, sec = 25) => { for (let i = 0; i < sec * 10; i++) { const v = await fn(); if (v) return v; await new Promise((r) => setTimeout(r, 100)); } throw new Error(`${what}: not after ${sec} s\n${started.map((c) => c.text().slice(-900)).join('\n--\n')}`); };
    const pids = new Set();
    const t = {
        f, isAlive, until,
        up: () => { const c = f.lol('up'); started.push(c); return c; },
        serving: (c) => until('the farm serves', async () => { if (c.exitCode !== null) throw new Error(`lol up ended: ${c.text().slice(-900)}`); const r = f.record(); return r && r.litellmPid && (await f.chats()) === 200 ? r : null; }),
        loading: async () => { await until('Basalt loads', async () => (await f.health()) === 503); pids.add(f.basaltPid()); return f.basaltPid(); },
        ended: (c) => until('lol up ends', () => c.exitCode !== null || c.signalCode),
        gone: (pid, what = 'Basalt ends') => { assert.ok(pid, what); pids.add(pid); return until(what, () => !isAlive(pid)); },
    };
    try { await body(t); } finally {
        for (const c of started) if (c.exitCode === null && !c.signalCode) c.kill('SIGKILL');
        const r = f.record(); for (const p of [...pids, r && r.litellmPid, f.basaltPid()]) if (p && isAlive(p)) { try { process.kill(p, 'SIGKILL'); } catch { /* gone */ } }
        await f.close();
    }
}

test('LiteLLM dies, or the farm is asked to stop: Basalt ends with it, and so does its key file', () => endsWith(async ({ f, up, serving, ended, gone }) => {
    let c = up(); let r = await serving(c);
    process.kill(r.litellmPid, 'SIGKILL');
    await ended(c); await gone(r.basaltPid);
    assert.ok(!fs.existsSync(path.join(f.farm, '.basalt.key')), 'its key file too');
    c = up(); r = await serving(c);
    f.set({ stop: 3000 });   // from the next start on: Basalt takes 3 s to leave the card, its port shut first
    f.signal(c, 'SIGTERM');
    await ended(c); await gone(r.basaltPid); await gone(r.litellmPid, 'LiteLLM ends');
    assert.equal(f.record(), null, 'nothing left in the record');
}));

test('llama.cpp the same: LiteLLM dies, and no llama-server is left', () => endsWith(async ({ up, serving, ended, gone }) => {
    const c = up(); const r = await serving(c);
    assert.ok(r.llamacppPid, 'it is the engine');
    process.kill(r.litellmPid, 'SIGKILL');
    await ended(c); await gone(r.llamacppPid, 'llama-server ends');
}, { llamacpp: true }));

test('the farm is killed: the next one, or the Farm app, ends the Basalt of the last run before it starts its own', () => endsWith(async ({ f, isAlive, until, up, serving, ended, gone }) => {
    f.set({ stop: 3000 });
    const c = up(); const r = await serving(c);
    c.kill('SIGKILL'); await ended(c);
    if (process.platform !== 'win32') assert.ok(isAlive(r.basaltPid), 'on Linux it outlives the farm: what this test is for');
    const p = require('../src/proc');
    const { rt, strangers } = await p.ownRuntime(f.record(), { root: f.farm });
    assert.deepEqual(strangers, [], 'both still this farm\'s');
    await p.endRecorded(rt);
    assert.ok(!isAlive(r.basaltPid) && !isAlive(r.litellmPid), 'gone when it returns, however long Basalt takes: the card is free for the next');
    if (process.platform === 'win32') return;   // Windows ends Basalt at once
    // Killed while it ends its Basalt: the record still names it.
    const c2 = up(); const r2 = await serving(c2);
    process.kill(r2.litellmPid, 'SIGKILL'); await until('it stops', () => /exited unexpectedly/.test(c2.text()));
    c2.kill('SIGKILL'); await ended(c2);
    assert.ok(isAlive(r2.basaltPid) && f.record() && f.record().basaltPid === r2.basaltPid, 'in the record until it has ended');
}));

// A farm that says it is unhealthy is left at once by every client, and each move starts Open WebUI again there (10 to 27 s).
const slowToLeave = async ({ f, up, serving, until }, atOnce) => {
    f.set({ stop: 13000 });   // the farm looks at its engine every 10 s
    const c = up(); await serving(c);
    const panel = async (p, body) => (await fetch(`http://127.0.0.1:${f.ports.panel}/lol/${p}`, { headers: { authorization: 'Bearer test', 'content-type': 'application/json' }, ...(body ? { method: 'POST', body: JSON.stringify(body) } : {}) })).json();
    const chat = async () => { const r = await fetch(`http://127.0.0.1:${f.ports.gate}/v1/chat/completions`, { method: 'POST', headers: { 'content-type': 'application/json', authorization: 'Bearer lol' }, body: JSON.stringify({ model: 'assistant', messages: [{ role: 'user', content: 'x' }] }) }); return `${r.status} ${await r.text()}`; };
    assert.equal((await panel('self')).healthy, true);
    const asked = await panel('admin/backend', { engine: 'llamacpp' }); assert.ok(asked.ok !== false, JSON.stringify(asked));
    await new Promise((r) => setTimeout(r, 300)); const told = await chat(); const seen = [];
    const job = await until('the switch ends', async () => { seen.push((await panel('self')).healthy); const { job: j } = await panel('admin/state'); return j && j.done && j; }, 40);
    assert.ok(job.ok, JSON.stringify(job));
    assert.equal(seen.filter((x) => x === false).length, 0, `unhealthy ${seen.filter((x) => x === false).length} times of ${seen.length}`);
    if (!atOnce) assert.match(told, /^503 .*lol_engine_starting/);
};
test('a switch from Basalt, which takes up to 20 s to leave a DGX Spark\'s card: the farm stays healthy, and a chat is told that its model is starting', () => endsWith((t) => slowToLeave(t, process.platform === 'win32')));   // Windows ends it at once
if (process.platform === 'win32') test('a switch from Strata, which ends by a command of its own: the same', () => endsWith(slowToLeave, { strata: true }));

test('the farm still starts, Basalt loads its model for minutes: a signal, `lol down` or a kill leaves no Basalt', () => endsWith(async ({ f, up, loading, serving, ended, gone }) => {
    f.set({ load: 60000 });
    let c = up(); let pid = await loading();
    f.signal(c, 'SIGTERM');
    await ended(c); await gone(pid);
    assert.ok(!/Starting LiteLLM/.test(c.text()), 'and it goes no further');
    c = up(); pid = await loading();
    const d = f.lol('down'); await ended(d); await gone(pid); await ended(c);
    assert.ok(!/Starting LiteLLM/.test(c.text()), 'lol down: the same');
    c = up(); pid = await loading();
    // `lol up` typed again meanwhile: refused, and the first keeps its Basalt.
    const two = up(); await ended(two);
    assert.ok(two.exitCode === 1 && /already starting/.test(two.text()) && f.record().basaltPid === pid, two.text().slice(-600));
    c.kill('SIGKILL'); await ended(c);
    f.set({ load: 100 });
    c = up(); await gone(pid); const r = await serving(c);
    assert.ok(r.basaltPid && r.basaltPid !== pid, 'the next farm has its own');
    f.signal(c, 'SIGTERM'); await ended(c); await gone(r.basaltPid);
}));

test('a farm that cannot start (another program has its port) takes its Basalt down and ends', () => endsWith(async ({ f, up, ended, gone, until }) => {
    const other = require('http').createServer(() => {}).listen(f.ports.gate, '127.0.0.1');
    try {
        const c = up();
        const pid = await until('Basalt starts', () => f.basaltPid());
        await ended(c); await gone(pid);
        assert.ok(/Seat gate could not bind/.test(c.text()) && c.exitCode === 1, c.text().slice(-600));
        assert.equal(f.record(), null);
    } finally { other.close(); }
}));

// A test that cannot run here (another OS, no venv, no symbolic links, a farm-only copy) returns 'skip': counted
// apart, so "N passed" never counts a check that did not run (review 2026-11-05).
let skipped = 0;
// And failures in the last line too: "313 passed" over a FAIL read as all well (review 2026-12-03).
let failed = 0;
(async () => {
    for (const { name, fn } of tests) {
        if (process.env.LOL_TEST_ONLY && !name.includes(process.env.LOL_TEST_ONLY)) continue;   // one group at a time
        try {
            if ((await fn()) === 'skip') { console.log(`  skip ${name}`); skipped++; }
            else { console.log(`  ok  ${name}`); passed++; }
        }
        catch (e) { console.error(`  FAIL ${name}\n       ${process.env.LOL_TEST_ONLY ? e.stack : e.message}`); process.exitCode = 1; failed++; }
    }
    console.log(`\n${passed} passed${skipped ? `, ${skipped} skipped` : ''}${failed ? `, ${failed} FAILED` : ''}`);
})();

