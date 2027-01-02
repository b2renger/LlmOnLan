// @ts-check
// The shell's main process, against the COMPILED output (build/main/*.js) — the same files the app
// runs. Docs review 2026-09-27, findings SA-1 … SA-6 and B-3. Electron is replaced by a stub in
// require's cache (the compiled modules only read app.getPath/isPackaged/getVersion from it), so
// nothing here starts a process, opens a socket or talks to a farm or to GitHub.
import assert from 'node:assert/strict';
import path from 'node:path';
import fs from 'node:fs';
import os from 'node:os';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const HERE = path.dirname(fileURLToPath(import.meta.url));
const SHELL = path.join(HERE, '..', '..', '..');
const BUILD = path.join(SHELL, 'build', 'main');
const SRC = path.join(SHELL, 'src', 'main');
const MODULES = ['farmSelect', 'discovery', 'configBridge', 'sidecar', 'sidecarManager', 'clientData', 'dataMigration', 'store', 'io', 'mcp', 'serial', 'webSearch', 'comfyqPrompts', 'comfyqImages',
  // Loaded by other suites with no staleness check of their own (review 2026-11-05, TST-6), and the ones loaded below.
  'outputs', 'homeAssistant', 'debugLog', 'projectGit', 'util', 'updater', 'pageWindow', 'mcpoSupervisor', 'paths'];
const WEB_FIXTURES = path.join(HERE, '..', 'fixtures', 'web');

/** @type {string[]} */
const temps = [];
const tempDir = (name) => {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), `lol-shell-main-${name}-`));
  temps.push(d);
  return d;
};

// ---- the Electron stub -------------------------------------------------------------------------
const USER_DATA = tempDir('userdata');
const fakeApp = {
  isPackaged: false,
  getPath: (/** @type {string} */ name) => (name === 'temp' ? os.tmpdir() : USER_DATA),
  getVersion: () => '0.0.0-test',
  getAppPath: () => SHELL,
};
function stubElectron() {
  const resolved = require.resolve('electron', { paths: [BUILD] });
  require.cache[resolved] = /** @type {any} */ ({ id: resolved, filename: resolved, loaded: true, exports: { app: fakeApp } });
}

/** Run `fn` with some process.env entries set (undefined = unset), then put them back. */
async function withEnv(/** @type {Record<string, string|undefined>} */ vars, /** @type {() => any} */ fn) {
  const saved = {};
  for (const k of Object.keys(vars)) {
    saved[k] = process.env[k];
    if (vars[k] === undefined) delete process.env[k]; else process.env[k] = vars[k];
  }
  try { return await fn(); } finally {
    for (const k of Object.keys(saved)) {
      if (saved[k] === undefined) delete process.env[k]; else process.env[k] = saved[k];
    }
  }
}

/** A Hugging Face cache entry the way snapshot_download leaves it. */
const MINILM = 'models--sentence-transformers--all-MiniLM-L6-v2';
const WHISPER = 'models--Systran--faster-whisper-base';
// What a finished download leaves in a snapshot — the files the sidecar's loaders were measured to need, one left out
// at a time (2026-10-08), written here from that measurement rather than copied from configBridge's list.
// [a, b] = either one. MiniLM without sentence_bert_config.json loads at the wrong length; Whisper needs its vocabulary.
const HF_NEEDS = {
  [MINILM]: ['modules.json', 'config.json', 'sentence_bert_config.json', '1_Pooling/config.json', ['tokenizer.json', 'vocab.txt'], ['model.safetensors', 'pytorch_model.bin']],
  [WHISPER]: ['config.json', 'model.bin', 'tokenizer.json', ['vocabulary.txt', 'vocabulary.json']],
};
/** A model in an HF cache, the way huggingface_hub lays it out: refs/main → snapshots/<rev>. `only` = just those
 *  files (a download cut off half-way), `rev` = another revision, `ref:false` = no ref written. */
function seedHf(/** @type {string} */ root, /** @type {string} */ repo, /** @type {string[]=} */ only, /** @type {{rev?:string, ref?:boolean}} */ o = {}) {
  const rev = o.rev || '0123abcd';
  const snap = path.join(root, repo, 'snapshots', rev);
  fs.mkdirSync(snap, { recursive: true });
  for (const f of only || HF_NEEDS[repo].map((x) => [x].flat()[0])) {
    fs.mkdirSync(path.dirname(path.join(snap, f)), { recursive: true });
    fs.writeFileSync(path.join(snap, f), '{}');
  }
  if (o.ref !== false) {
    fs.mkdirSync(path.join(root, repo, 'refs'), { recursive: true });
    fs.writeFileSync(path.join(root, repo, 'refs', 'main'), rev);   // hub writes the hash with no newline
  }
  return snap;
}

/** A farm the way discovery hands it to index.ts. */
function farm(/** @type {Record<string, any>} */ o) {
  return {
    v: 1, id: o.id, name: o.id, proxyPort: 4000, httpPort: 41997, ips: [], endpoint: '', openaiBaseUrl: '',
    requiresKey: !!o.requiresKey, models: o.models || [{ id: 'gemma4:12b', default: true }], healthy: o.healthy !== false,
    version: 'x', ts: 0, _source: 'beacon', _host: o.host || `10.0.0.${o.n || 5}`, _lastSeen: 0, _stale: !!o.stale,
    ...(o.capacity ? { capacity: o.capacity } : {}),
    ...(o.extra || {}),
  };
}

export default (test) => {
  test('the compiled main modules are present and not stale', () => {
    for (const m of MODULES) {
      const built = path.join(BUILD, `${m}.js`);
      assert.ok(fs.existsSync(built), `missing ${built} — run: npm --prefix shell run build`);
      assert.ok(fs.statSync(built).mtimeMs >= fs.statSync(path.join(SRC, `${m}.ts`)).mtimeMs,
        `build/main/${m}.js is older than ${m}.ts — run: npm --prefix shell run build`);
    }
  });

  stubElectron();
  const FS = require(path.join(BUILD, 'farmSelect.js'));
  const { Discovery } = require(path.join(BUILD, 'discovery.js'));
  const CB = require(path.join(BUILD, 'configBridge.js'));
  const MCP = require(path.join(BUILD, 'mcp.js'));
  const { SidecarSupervisor } = require(path.join(BUILD, 'sidecar.js'));
  const SM = require(path.join(BUILD, 'sidecarManager.js'));
  const CD = require(path.join(BUILD, 'clientData.js'));
  const DM = require(path.join(BUILD, 'dataMigration.js'));
  const STORE = require(path.join(BUILD, 'store.js'));

  // ------------------------------------------------ the Computer as an MCP server (2026-09-27)
  test('MCP: initialize, tools/list and tools/call by JSON-RPC; a notification gets nothing; the tools carry their schema', async () => {
    const calls = [];
    const deps = { token: 't0k', version: '0.2.0', tools: () => MCP.TOOLS, call: async (name, args) => { calls.push([name, args]); return name === 'read_graph' ? { text: '{"boxes":[]}' } : { text: 'no', isError: true }; } };
    const init = await MCP.handleRpc({ jsonrpc: '2.0', id: 1, method: 'initialize', params: { protocolVersion: '2025-06-18' } }, deps);
    assert.equal(init.result.serverInfo.name, 'llmonlan-computer');
    assert.deepEqual(init.result.capabilities, { tools: { listChanged: false } });
    assert.equal(await MCP.handleRpc({ jsonrpc: '2.0', method: 'notifications/initialized' }, deps), null);
    const list = await MCP.handleRpc({ jsonrpc: '2.0', id: 2, method: 'tools/list' }, deps);
    assert.ok(list.result.tools.length >= 9 && list.result.tools.every((t) => t.name && t.description && t.inputSchema && t.inputSchema.type === 'object'));
    const read = await MCP.handleRpc({ jsonrpc: '2.0', id: 3, method: 'tools/call', params: { name: 'read_graph', arguments: {} } }, deps);
    assert.deepEqual(read.result, { content: [{ type: 'text', text: '{"boxes":[]}' }], isError: false });
    const refused = await MCP.handleRpc({ jsonrpc: '2.0', id: 4, method: 'tools/call', params: { name: 'run_graph', arguments: {} } }, deps);
    assert.equal(refused.result.isError, true, 'a refusal is an error the model reads, not a protocol error');
    assert.equal((await MCP.handleRpc({ jsonrpc: '2.0', id: 5, method: 'tools/call', params: { name: 'format_disk' } }, deps)).error.code, -32602);
    assert.equal((await MCP.handleRpc({ jsonrpc: '2.0', id: 6, method: 'resources/list' }, deps)).error.code, -32601);
    assert.deepEqual(calls.map((c) => c[0]), ['read_graph', 'run_graph']);
  });

  test('MCP: the page\'s published graphs become tools; main keeps only what a tool needs, each of a bounded size (COMPUTER_BACKEND_PLAN step 2)', () => {
    const good = { name: 'graph_caption', description: 'x'.repeat(2000), inputSchema: { type: 'object', properties: { photo: { type: 'string', description: 'y'.repeat(200), evil: 1 }, 'not a name': { type: 'string' } } }, id: 'g1' };
    const [tool, ...rest] = MCP.publishedTools([good, { ...good, description: 'the same name again' }, null, 'x', { name: 'run_graph', inputSchema: {} }, { name: 'graph_Bad Name' }, { name: 'home_command' }]);
    assert.deepEqual(rest, [], 'nothing takes the name of a tool of ours, nor twice the same one');
    assert.deepEqual([Object.keys(tool), tool.description.length, tool.inputSchema], [['name', 'description', 'inputSchema'], 900, { type: 'object', properties: { photo: { type: 'string', description: 'y'.repeat(80) } }, required: ['photo'] }]);
    assert.ok(!MCP.TOOLS.some((t) => /^graph_/.test(t.name)), 'the prefix is the published graphs\' own');
    assert.equal(MCP.publishedTools(Array.from({ length: 60 }, (_, i) => ({ ...good, name: `graph_g${i}` }))).length, 24);
    for (const bad of [null, undefined, {}, 'x', 3]) assert.deepEqual(MCP.publishedTools(bad), []);
  });

  test('MCP over HTTP: a chat that hangs up before the answer (Stop in Open WebUI) is told to the page, once; an answered call is not', async () => {
    const { withHome } = require(path.join(BUILD, 'homeAssistant.js'));
    const { withComfyq } = require(path.join(BUILD, 'comfyqPrompts.js'));
    /** @type {any[]} */ const page = [];
    const caller = MCP.pageCaller((m) => { page.push(m); if (m.name === 'list_graphs') queueMicrotask(() => caller.answered(m.id, { text: '[]' })); });
    // The chain main builds (index.ts): the signal goes through both wrappers.
    const srv = await MCP.startMcpServer({ token: 't', version: '0', ...withComfyq(withHome(/** @type {any} */ ({ linked: () => false }), () => MCP.TOOLS, caller.call)) }, 0);
    try {
      const call = (name, signal) => fetch(`http://127.0.0.1:${srv.address().port}/mcp`, { method: 'POST', signal, headers: { 'content-type': 'application/json', authorization: 'Bearer t' }, body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name, arguments: {} } }) });
      const until = async (n) => { for (let i = 0; i < 100 && page.length < n; i++) await new Promise((r) => setTimeout(r, 20)); };
      assert.equal((await (await call('list_graphs')).json()).result.content[0].text, '[]');
      const ctl = new AbortController();
      const going = call('run_graph', ctl.signal).catch(() => 'hung up');
      await until(2);
      ctl.abort();
      assert.equal(await going, 'hung up');
      await until(3);
      assert.deepEqual(page.map((m) => [m.name, m.gone]), [['list_graphs', undefined], ['run_graph', undefined], [undefined, true]]);
      assert.equal(page[2].id, page[1].id, 'the page knows which call');
    } finally { srv.closeAllConnections(); srv.close(); }
  });

  test('MCP over HTTP: loopback, the bearer token, POST only; OWUI gets it as a public tool-server env', async () => {
    const deps = { token: 'secret-token', version: '0', tools: () => MCP.TOOLS, call: async () => ({ text: 'ok' }) };
    const srv = await MCP.startMcpServer(deps, 0);
    const url = 'http://127.0.0.1:' + srv.address().port + '/mcp';
    const post = (h, body) => fetch(url, { method: 'POST', headers: { 'content-type': 'application/json', ...h }, body: JSON.stringify(body) });
    try {
      assert.equal(srv.address().address, '127.0.0.1', 'this machine only');
      assert.equal((await post({}, { jsonrpc: '2.0', id: 1, method: 'ping' })).status, 401);
      assert.equal((await post({ authorization: 'Bearer nope-token!' }, { jsonrpc: '2.0', id: 1, method: 'ping' })).status, 401);
      const r = await post({ authorization: 'Bearer secret-token' }, { jsonrpc: '2.0', id: 1, method: 'tools/list' });
      assert.equal(r.status, 200);
      assert.ok((await r.json()).result.tools.some((t) => t.name === 'add_box'));
      assert.equal((await post({ authorization: 'Bearer secret-token' }, { jsonrpc: '2.0', method: 'notifications/initialized' })).status, 202);
      assert.equal((await fetch(url, { headers: { authorization: 'Bearer secret-token' } })).status, 405, 'no server-sent stream');
      // Critic N5: a request addressed to another name (DNS rebinding) is refused, even with the bearer.
      const http = require('http');
      const status = await new Promise((resolve, reject) => {
        const req = http.request({ host: '127.0.0.1', port: srv.address().port, path: '/mcp', method: 'POST',
          headers: { host: `evil.example:${srv.address().port}`, authorization: 'Bearer secret-token', 'content-type': 'application/json' } },
        (res) => { res.resume(); resolve(res.statusCode); });
        req.on('error', reject);
        req.end(JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'ping' }));
      });
      assert.equal(status, 403);
    } finally { srv.close(); }
    const env = JSON.parse(CB.toolServerConnections({ url: 'http://127.0.0.1:41995/mcp', token: 'secret-token' }, null));
    assert.deepEqual([env[0].type, env[0].auth_type, env[0].key, env[0].config.enable, env[0].info.id], ['mcp', 'bearer', 'secret-token', true, 'lol-computer']);
    // COMFYQ_PLAN step 4 (2026-12-22): ComfyQ as its own tool server, after the Computer, on the same listener and bearer.
    const both = JSON.parse(CB.toolServerConnections({ url: 'http://127.0.0.1:41995/mcp', token: 'tk', comfyqUrl: 'http://127.0.0.1:41995/comfyq' }, null));
    assert.deepEqual(both.map((/** @type {any} */ s) => [s.type, s.info.id, s.info.name, s.url, s.key, s.auth_type]), [['mcp', 'lol-computer', 'LlmOnLan Computer', 'http://127.0.0.1:41995/mcp', 'tk', 'bearer'], ['mcp', 'lol-comfyq', 'ComfyQ', 'http://127.0.0.1:41995/comfyq', 'tk', 'bearer']]);
    // APPS_DOOR_PLAN step 1 (2026-12-29): the creative apps, with the header Open WebUI fills with the chat's id. The id is
    // the one the page selects (app.js selectAppsDoor), and the header the one the door reads.
    const apps = JSON.parse(CB.toolServerConnections({ url: 'http://127.0.0.1:41995/mcp', token: 'tk', appsUrl: 'http://127.0.0.1:41995/apps' }, null))[1];
    assert.deepEqual([apps.type, apps.info.id, apps.url, apps.key, apps.auth_type, apps.headers, apps.config], ['mcp', 'lol-apps', 'http://127.0.0.1:41995/apps', 'tk', 'bearer', { 'x-lol-chat': '{{CHAT_ID}}' }, { enable: true }]);
    assert.equal(require(path.join(BUILD, 'appsDoor.js')).CHAT_HEADER, 'x-lol-chat');
    assert.ok(fs.readFileSync(path.join(SHELL, 'renderer', 'app.js'), 'utf8').includes("SEL = 'server:mcp:lol-apps'"));
  });

  // BLENDER_TOOLS_ENV_PLAN (2026-11-27): Blender's mcpo reaches Open WebUI by env, as the Computer does, because
  // 0.13.4 dropped a person's own tool servers (where the renderer used to write it).
  test('BLENDER_TOOLS_ENV: TOOL_SERVER_CONNECTIONS carries Blender\'s mcpo while the switch is on, beside the Computer', () => {
    const data = tempDir('blenderenv');
    const computer = { url: 'http://127.0.0.1:41995/mcp', token: 'ct' };
    const blender = { url: 'http://127.0.0.1:8765', apiKey: 'bk' };
    try {
      CB.setComputerMcp(computer); CB.setBlenderTools(blender);
      const both = JSON.parse(CB.buildSidecarEnv({ endpoint: null, dataDir: data }).TOOL_SERVER_CONNECTIONS);
      assert.deepEqual(both.map((s) => [s.type, s.info.id]), [['mcp', 'lol-computer'], ['openapi', 'lol-blender']], 'the Computer first, then Blender');
      assert.deepEqual([both[1].url, both[1].path, both[1].auth_type, both[1].key, both[1].config.enable], ['http://127.0.0.1:8765', '/openapi.json', 'bearer', 'bk', true]);
      assert.ok(!('access_grants' in both[1].config), 'admin-only, which the one local user is (WEBUI_AUTH=false)');
      CB.setBlenderTools(null);
      const off = JSON.parse(CB.buildSidecarEnv({ endpoint: null, dataDir: data }).TOOL_SERVER_CONNECTIONS);
      assert.deepEqual(off.map((s) => s.info.id), ['lol-computer'], 'off: the Computer alone');
      CB.setComputerMcp(null);
      assert.equal(CB.buildSidecarEnv({ endpoint: null, dataDir: data }).TOOL_SERVER_CONNECTIONS, undefined, 'neither: no setting at all');
      CB.setBlenderTools(blender);
      assert.deepEqual(JSON.parse(CB.buildSidecarEnv({ endpoint: null, dataDir: data }).TOOL_SERVER_CONNECTIONS).map((s) => s.info.id), ['lol-blender']);
    } finally { CB.setComputerMcp(null); CB.setBlenderTools(null); }
  });

  // TWINMOTION_MCP_PLAN (the owner, 2026-12-23): Twinmotion's own MCP server, built into Twinmotion (HTTP, this computer
  // only, no key), reaches Open WebUI as one more entry while Preferences' switch is on.
  test('TWINMOTION: its entry while the switch is on (type mcp, no key, its port), Blender\'s and the Computer\'s kept; set at boot and on a change', () => {
    const data = tempDir('twinmotionenv');
    assert.equal(CB.twinmotionUrl(8100), 'http://localhost:8100/mcp');
    assert.equal(CB.twinmotionUrl(9123), 'http://localhost:9123/mcp');
    assert.equal(CB.twinmotionUrl(NaN), 'http://localhost:8100/mcp', 'no port: the default');
    assert.equal(CB.twinmotionUrl(70000), 'http://localhost:65535/mcp', 'held to a real port');
    try {
      CB.setComputerMcp({ url: 'http://127.0.0.1:41995/mcp', token: 'ct' });
      CB.setBlenderTools({ url: 'http://127.0.0.1:8765', apiKey: 'bk' });
      CB.setTwinmotionTools({ url: CB.twinmotionUrl(8100) });
      const all = JSON.parse(CB.buildSidecarEnv({ endpoint: null, dataDir: data }).TOOL_SERVER_CONNECTIONS);
      assert.deepEqual(all.map((s) => s.info.id), ['lol-computer', 'lol-blender', 'lol-twinmotion']);
      const tw = all[2];
      assert.deepEqual([tw.type, tw.url, tw.auth_type, 'key' in tw, tw.config.enable, tw.info.name], ['mcp', 'http://localhost:8100/mcp', 'none', false, true, 'Twinmotion'],
        'no key: Open WebUI 0.14 sends a header only for bearer, session and its OAuth types');
      assert.match(tw.info.description, /real \(Ctrl\+Z in Twinmotion undoes them\)/);
      CB.setTwinmotionTools(null);
      assert.deepEqual(JSON.parse(CB.buildSidecarEnv({ endpoint: null, dataDir: data }).TOOL_SERVER_CONNECTIONS).map((s) => s.info.id), ['lol-computer', 'lol-blender'], 'off: no entry');
    } finally { CB.setComputerMcp(null); CB.setBlenderTools(null); CB.setTwinmotionTools(null); }
    const index = fs.readFileSync(path.join(SHELL, 'src', 'main', 'index.ts'), 'utf8');
    const boot = index.slice(index.indexOf('let blenderOn = settings.blenderMcp;'));
    assert.ok(boot.indexOf('setAppTools();') > 0 && boot.indexOf('setAppTools();') < boot.indexOf('sidecar.start('), 'at boot its address is in the env before Open WebUI first starts');
    for (const h of ["'set-twinmotion-enabled'", "'set-twinmotion-port'", "'set-unreal-enabled'", "'set-unreal-port'"]) {
      const at = index.indexOf(`ipcMain.handle(${h}`);
      assert.ok(at > 0 && index.slice(at, at + 400).includes('syncAppTools()'), `${h}: Open WebUI's env follows`);
    }
    const setApp = index.slice(index.indexOf('function setAppTools()'), index.indexOf('function syncAppTools()'));
    assert.ok(setApp.includes('setTwinmotionTools(s.twinmotionMcp ? { url: twinmotionUrl(s.twinmotionPort) } : null)') && setApp.includes('setUnrealTools(s.unrealMcp ? { url: unrealUrl(s.unrealPort) } : null)'), 'each from its own switch and port');
    const store = fs.readFileSync(path.join(SHELL, 'src', 'main', 'store.ts'), 'utf8');
    assert.ok(/twinmotionMcp: false,/.test(store) && /twinmotionPort: 8100,/.test(store), 'off by default, port 8100');
    assert.ok(/unrealMcp: false,/.test(store) && /unrealPort: 8000,/.test(store), 'Unreal: off by default, port 8000');
  });

  // OWUI_IMAGE_EDIT_PLAN (the owner, 2026-12-23 14:21: on whenever the farm offers ComfyQ, generation too): Open WebUI's
  // own image engines point at this client's listener, by env only, while the farm's ComfyQ plugin is switched on.
  test('OWUI_IMAGE_EDIT: the farm\'s ComfyQ switch, not its machines or health, decides; it rides in the saved context', () => {
    const on = { plugins: { comfyq: { enabled: true, healthy: true } }, comfyq: { machines: 4, models: 7 } };
    const ctx = FS.farmContext(farm({ id: 'c', extra: on }), null);
    assert.equal(ctx.comfyq, true);
    assert.equal(FS.sameContext(ctx, FS.farmContext(farm({ id: 'c', extra: { ...on, comfyq: { machines: 1, models: 2 } } }), null)), true, 'a machine coming or going restarts nothing');
    assert.equal(FS.sameContext(ctx, FS.farmContext(farm({ id: 'c', extra: { ...on, plugins: { comfyq: { enabled: true, healthy: false } }, comfyq: null } }), null)), true, 'nor the plugin\'s health');
    const off = FS.farmContext(farm({ id: 'c', extra: { plugins: { comfyq: { enabled: false } } } }), null);
    assert.equal(off.comfyq, false);
    assert.equal(FS.sameContext(ctx, off), false, 'the operator switching ComfyQ off is a change: Open WebUI restarts without the image engines');
    assert.equal(FS.farmContext(farm({ id: 'old' }), null).comfyq, false, 'a farm older than the plugin: off');
    assert.equal(FS.persistedContext(ctx).lastFarmComfyq, true, 'saved, so a cold launch boots with it and the first beacon restarts nothing');
  });

  test('OWUI_IMAGE_EDIT: Open WebUI\'s ten image values while the farm offers ComfyQ and the listener runs; none otherwise', () => {
    const data = tempDir('imagesenv');
    const base = 'http://127.0.0.1:41995/images/v1';
    try {
      CB.setComputerMcp({ url: 'http://127.0.0.1:41995/mcp', token: 'ct', imagesUrl: base });
      const env = CB.buildSidecarEnv({ endpoint: null, dataDir: data, comfyq: true });
      assert.deepEqual({
        ENABLE_IMAGE_GENERATION: env.ENABLE_IMAGE_GENERATION, IMAGE_GENERATION_ENGINE: env.IMAGE_GENERATION_ENGINE, IMAGES_OPENAI_API_BASE_URL: env.IMAGES_OPENAI_API_BASE_URL,
        IMAGES_OPENAI_API_KEY: env.IMAGES_OPENAI_API_KEY, IMAGE_GENERATION_MODEL: env.IMAGE_GENERATION_MODEL,
        ENABLE_IMAGE_EDIT: env.ENABLE_IMAGE_EDIT, IMAGE_EDIT_ENGINE: env.IMAGE_EDIT_ENGINE, IMAGES_EDIT_OPENAI_API_BASE_URL: env.IMAGES_EDIT_OPENAI_API_BASE_URL,
        IMAGES_EDIT_OPENAI_API_KEY: env.IMAGES_EDIT_OPENAI_API_KEY, IMAGE_EDIT_MODEL: env.IMAGE_EDIT_MODEL,
      }, {
        ENABLE_IMAGE_GENERATION: 'true', IMAGE_GENERATION_ENGINE: 'openai', IMAGES_OPENAI_API_BASE_URL: base, IMAGES_OPENAI_API_KEY: 'ct', IMAGE_GENERATION_MODEL: 'comfyq-picture',
        ENABLE_IMAGE_EDIT: 'true', IMAGE_EDIT_ENGINE: 'openai', IMAGES_EDIT_OPENAI_API_BASE_URL: base, IMAGES_EDIT_OPENAI_API_KEY: 'ct', IMAGE_EDIT_MODEL: 'comfyq-edit',
      });
      assert.equal(env.ENABLE_PERSISTENT_CONFIG, 'false', '0.14.3 rebuilds its image connections from this env at every start only with persistence off');
      const none = (e) => Object.keys(e).filter((k) => /^(ENABLE_IMAGE|IMAGE_|IMAGES_)/.test(k));
      assert.deepEqual(none(CB.buildSidecarEnv({ endpoint: null, dataDir: data, comfyq: false })), [], 'the farm offers no ComfyQ: nothing');
      CB.setComputerMcp({ url: 'http://127.0.0.1:41995/mcp', token: 'ct' });
      assert.deepEqual(none(CB.buildSidecarEnv({ endpoint: null, dataDir: data, comfyq: true })), [], 'the listener is not up (its port was taken): nothing');
    } finally { CB.setComputerMcp(null); }
    // index.ts carries the flag everywhere Open WebUI is launched from (as contextPerSlot), and points the listener's images API at ComfyQ.
    const index = fs.readFileSync(path.join(SHELL, 'src', 'main', 'index.ts'), 'utf8');
    assert.equal((index.match(/contextPerSlot: currentCtxPerSlot, comfyq: currentComfyq/g) || []).length, 4, 'each sidecar.start');
    assert.ok(index.includes('next.ctxPerSlot, next.embed, next.stt, next.comfyq)'), 'the repoint');
    assert.ok(index.includes('currentComfyq = next.comfyq;') && index.includes('currentComfyq = seed ? seed.comfyq : !!settings.lastFarmComfyq;'), 'a farm move and the cold boot');
    assert.ok(/images: makeComfyqImages\(\{ farm: activeSelf, waitMs: \(\) => imagesWaitMs\(bundledOwuiVersion\(\)\) \}\)/.test(index) && index.includes('imagesUrl: `http://127.0.0.1:${MCP_PORT}${IMAGES_PATH}`'));
  });

  // UNREAL_MCP_PLAN (the owner, 2026-12-23 12:33): the Unreal Editor's own server (UE 5.9's plugin, 127.0.0.1:8000/mcp, no
  // key), the same way, after Twinmotion's.
  test('UNREAL: its entry while the switch is on (type mcp, 127.0.0.1, no key), after Twinmotion\'s; off: none', () => {
    const data = tempDir('unrealenv');
    assert.equal(CB.unrealUrl(8000), 'http://127.0.0.1:8000/mcp');
    assert.equal(CB.unrealUrl(undefined), 'http://127.0.0.1:8000/mcp', 'no port: the default');
    try {
      CB.setTwinmotionTools({ url: CB.twinmotionUrl(8100) });
      CB.setUnrealTools({ url: CB.unrealUrl(8001) });
      const all = JSON.parse(CB.buildSidecarEnv({ endpoint: null, dataDir: data }).TOOL_SERVER_CONNECTIONS);
      assert.deepEqual(all.map((s) => s.info.id), ['lol-twinmotion', 'lol-unreal']);
      const ue = all[1];
      assert.deepEqual([ue.type, ue.url, ue.auth_type, 'key' in ue, ue.config.enable, ue.info.name], ['mcp', 'http://127.0.0.1:8001/mcp', 'none', false, true, 'Unreal Editor']);
      assert.match(ue.info.description, /call_tool/, 'its tools sit behind its four meta-tools: the description says how');
      assert.match(fs.readFileSync(path.join(SHELL, 'renderer', 'index.html'), 'utf8'), /<textarea[^>]*id="unreal-words"[^>]* readonly[^>]*>[^<]*scale = size \/ 100[^<]*<\/textarea>/, 'the help gives the words for the editor\'s Instructions, which the bench reads there (docs/spike/runs/mcp-round/unreal.py)');
      CB.setUnrealTools(null);
      assert.deepEqual(JSON.parse(CB.buildSidecarEnv({ endpoint: null, dataDir: data }).TOOL_SERVER_CONNECTIONS).map((s) => s.info.id), ['lol-twinmotion'], 'off: no entry');
    } finally { CB.setTwinmotionTools(null); CB.setUnrealTools(null); }
  });

  test('TWINMOTION: Test connection reads an MCP server\'s hello (a JSON answer or an event stream), and says what answers otherwise', async () => {
    const U = require(path.join(BUILD, 'util.js'));
    const http = require('http');
    /** @type {any[]} */ const seen = [];
    const srv = http.createServer((req, res) => {
      let b = ''; req.on('data', (d) => { b += d; }); req.on('end', () => {
        seen.push({ url: req.url, origin: req.headers.origin || null, accept: req.headers.accept, body: JSON.parse(b || '{}') });
        const hello = { jsonrpc: '2.0', id: 1, result: { protocolVersion: '2025-06-18', serverInfo: { name: 'Twinmotion', version: '2026.2' }, capabilities: { tools: {} } } };
        if (req.url === '/mcp') { res.writeHead(200, { 'content-type': 'application/json' }); return res.end(JSON.stringify(hello)); }
        if (req.url === '/sse') { res.writeHead(200, { 'content-type': 'text/event-stream' }); return res.end(`event: message\ndata: ${JSON.stringify(hello)}\n\n`); }
        res.writeHead(404, { 'content-type': 'text/html' }); res.end('<h1>not here</h1>');
      });
    });
    await new Promise((r) => srv.listen(0, '127.0.0.1', r));
    const port = srv.address().port;
    try {
      assert.deepEqual(await U.probeMcp(`http://127.0.0.1:${port}/mcp`), { ok: true, name: 'Twinmotion', version: '2026.2' });
      assert.deepEqual(await U.probeMcp(`http://127.0.0.1:${port}/sse`), { ok: true, name: 'Twinmotion', version: '2026.2' }, 'an event stream too');
      assert.deepEqual(await U.probeMcp(`http://127.0.0.1:${port}/other`), { ok: false, why: 'something answers (HTTP 404), but not an MCP server' });
      assert.equal(seen[0].body.method, 'initialize');
      assert.equal(seen[0].origin, null, 'no Origin header, as a program (Open WebUI\'s server) sends it');
      assert.match(seen[0].accept, /application\/json/);
    } finally { srv.close(); }
    const free = await new Promise((r) => { const s = http.createServer(); s.listen(0, '127.0.0.1', () => { const p = s.address().port; s.close(() => r(p)); }); });
    assert.deepEqual(await U.probeMcp(`http://127.0.0.1:${free}/mcp`, 1500), { ok: false, why: 'nothing answers there' });
  });

  test('BLENDER_TOOLS_ENV: the sidecar restarts Open WebUI when the tool servers change, never inside its start, and not for the rest of the env', () => {
    const src = fs.readFileSync(path.join(SHELL, 'src', 'main', 'sidecar.ts'), 'utf8');
    const body = src.slice(src.indexOf('async reloadToolServers()'), src.indexOf('// True while a kill could land inside'));
    assert.ok(/buildSidecarEnv\(this\.launchOpts\(\)\)\.TOOL_SERVER_CONNECTIONS === this\.launchedTools\) return;/.test(body), 'only TOOL_SERVER_CONNECTIONS is compared');
    assert.ok(body.indexOf('if (this.isBooting()) { this.toolsStale = true; return; }') < body.indexOf('await this.stop('), 'a start is never killed');
    assert.ok(src.includes('this.launchedTools = built.TOOL_SERVER_CONNECTIONS;'), 'each start records what it launched with');
    const apply = src.slice(src.indexOf('private applyDeferred()'), src.indexOf('async reloadToolServers()'));
    assert.ok(apply.indexOf('await this.repoint(') < apply.indexOf('await this.reloadToolServers()'), 'after a start: a waiting move first, then the tool servers');
    const index = fs.readFileSync(path.join(SHELL, 'src', 'main', 'index.ts'), 'utf8');
    const boot = index.slice(index.indexOf('let blenderOn = settings.blenderMcp;'));
    assert.ok(boot.indexOf('await mcpo.reservePort()') < boot.indexOf('setBlenderTools(mcpo.plannedConnection())')
      && boot.indexOf('setBlenderTools(mcpo.plannedConnection())') < boot.indexOf('sidecar.start('), 'at boot mcpo\'s address is in the env before Open WebUI first starts');
    const toggle = index.slice(index.indexOf("ipcMain.handle('set-blender-enabled'"), index.indexOf("ipcMain.handle('set-blender-port'"));
    assert.ok(toggle.indexOf('await mcpo.reservePort()') < toggle.indexOf('syncBlenderTools()'), 'the switch: the port first, then the env');
  });

  // -------------------------------------------- plugin keys tied to the farm password (2026-09-27)
  test('applyPluginKeys: a keyed farm\'s plugin keys come from the fetched answer, never from the beacon', () => {
    const keyed = { id: 'f', requiresKey: true, extract: { url: 'http://h:8888', key: null }, classify: { url: 'http://h:8891', key: null }, stt: null };
    // No password stored, or an open farm: nothing to do.
    assert.deepEqual(FS.applyPluginKeys(keyed, null, undefined, 0), { farm: keyed, fetchSig: null });
    const open = { ...keyed, requiresKey: false, extract: { url: 'http://h:8888', key: 'ek' } };
    assert.equal(FS.applyPluginKeys(open, 'pw', undefined, 0).fetchSig, null);
    // First time: fetch, and hand on the farm untouched meanwhile.
    const first = FS.applyPluginKeys(keyed, 'pw', undefined, 0);
    assert.ok(first.fetchSig && first.farm === keyed);
    // The answer is in: keys filled, no refetch.
    const hit = { sig: first.fetchSig, keys: { extract: 'ek', classify: 'ck', stt: null }, retryAt: 60_000 };
    const done = FS.applyPluginKeys(keyed, 'pw', hit, 1000);
    assert.equal(done.fetchSig, null);
    assert.deepEqual([done.farm.extract.key, done.farm.classify.key], ['ek', 'ck']);
    assert.equal(keyed.extract.key, null, 'the discovered farm is not mutated');
    // Another password (rotated, re-entered): fetch again.
    assert.ok(FS.applyPluginKeys(keyed, 'pw2', hit, 1000).fetchSig);
    // A failed fetch retries only after its retryAt.
    const failed = { sig: first.fetchSig, keys: {}, retryAt: 60_000 };
    assert.equal(FS.applyPluginKeys(keyed, 'pw', failed, 1000).fetchSig, null);
    assert.ok(FS.applyPluginKeys(keyed, 'pw', failed, 60_000).fetchSig);
    // Release critic R3: a plugin restart mints a new key; its new keyId is a new fetch.
    const restarted = { ...keyed, extract: { url: 'http://h:8888', key: null, keyId: 'aa11bb22' } };
    assert.ok(FS.applyPluginKeys(restarted, 'pw', hit, 1000).fetchSig, 'a changed keyId refetches');
    // Release critic R2: while that fetch is out, the loader OWUI already has for the same URL stays,
    // so a pending fetch never changes the launch env.
    const pending = FS.farmContext({ ...keyed, _host: 'h', proxyPort: 4000, models: [] }, 'pw');
    assert.equal(pending.extract, null);
    const known = { url: 'http://h:8888', key: 'ek' };
    assert.deepEqual(FS.keepPending(pending, keyed, { extract: known, embed: null }).extract, known);
    assert.equal(FS.keepPending(pending, keyed, { extract: { url: 'http://other:8888', key: 'x' }, embed: null }).extract, null, 'another address: not kept');
    assert.equal(FS.keepPending(pending, { ...keyed, requiresKey: false }, { extract: known, embed: null }).extract, null, 'an open farm: nothing pending');
    // The farm context then carries the fetched OCR key to OWUI.
    const ctx = FS.farmContext({ ...done.farm, _host: 'h', proxyPort: 4000, models: [] }, 'pw');
    assert.deepEqual(ctx.extract, { url: 'http://h:8888', key: 'ek' });
  });

  // ---------------------------------------------------------------- SA-5: the pin can be removed
  test('SA-5 chooseActive: a pin wins; with the pin cleared, least-busy selection applies again', () => {
    const busy = farm({ id: 'busy', n: 5, capacity: { slots: 1, clients: 1 } });   // 100 %
    const idle = farm({ id: 'idle', n: 6, capacity: { slots: 2, clients: 0 } });   //   0 %
    const farms = [busy, idle];
    const base = { selectedFarmId: null, activeFarmId: null, currentEndpoint: null, usable: () => true, rng: () => 0 };

    assert.equal(FS.chooseActive(farms, { ...base, selectedFarmId: 'busy' }).id, 'busy', 'the pin beats load');
    assert.equal(FS.chooseActive(farms, base).id, 'idle', 'no pin, nothing current: the least busy farm');
    assert.equal(FS.chooseActive(farms, { ...base, activeFarmId: 'busy' }).id, 'busy',
      'unpinning keeps a healthy current farm (sticky — no needless OWUI restart)');
    // The class of 2026-11-17: a farm quiet for 12 s (stale) lost even its pin, and every move restarted Open WebUI.
    const NOW = 1_000_000;
    const quiet = (/** @type {number} */ ms) => ({ ...busy, _stale: true, _lastSeen: NOW - ms });
    assert.equal(FS.chooseActive([quiet(20_000), idle], { ...base, selectedFarmId: 'busy', activeFarmId: 'busy', now: NOW }).id, 'busy',
      'a pinned farm quiet for 20 s keeps Open WebUI (QUIET_GRACE_MS)');
    assert.equal(FS.chooseActive([quiet(20_000), idle], { ...base, activeFarmId: 'busy', now: NOW }).id, 'busy',
      'on Automatic too: the farm in use keeps Open WebUI while only quiet');
    assert.equal(FS.chooseActive([quiet(20_000), idle], { ...base, currentEndpoint: 'http://10.0.0.5:4000/v1', now: NOW }).id, 'busy',
      'and the farm Open WebUI was booted with');
    assert.equal(FS.chooseActive([quiet(FS.QUIET_GRACE_MS + 1000), idle], { ...base, selectedFarmId: 'busy', activeFarmId: 'busy', now: NOW }).id, 'idle',
      'a pinned farm silent past the grace fails over');
    assert.equal(FS.chooseActive([{ ...busy, healthy: false, _lastSeen: NOW }, idle], { ...base, selectedFarmId: 'busy', activeFarmId: 'busy', now: NOW }).id, 'idle',
      'a farm that says it is unhealthy is left at once');
    assert.equal(FS.chooseActive([quiet(20_000)], { ...base, now: NOW }), null,
      'a new pick stays strict: a quiet farm nobody uses is not chosen');
    assert.equal(FS.chooseActive([farm({ id: 'locked', requiresKey: true })], { ...base, usable: (f) => !f.requiresKey }), null,
      'a keyed farm without a password is never auto-picked');
  });

  test('SA-5 pickLeastLoaded: a coordinator absorbs the fleet; ties inside the band are scattered', () => {
    const a = farm({ id: 'a', n: 5, capacity: { slots: 4, clients: 0 } });
    const b = farm({ id: 'b', n: 6, capacity: { slots: 4, clients: 0 } });
    const coord = farm({ id: 'c', n: 7, capacity: { slots: 4, clients: 4 }, extra: { coordinator: true } });
    assert.equal(FS.pickLeastLoaded([a, b, coord], () => true, () => 0).id, 'c');
    assert.equal(FS.pickLeastLoaded([a, b], () => true, () => 0).id, 'a');
    assert.equal(FS.pickLeastLoaded([a, b], () => true, () => 0.99).id, 'b');
  });

  // ---------------------------------------------------------------- SA-4: the whole context, key included
  test('SA-4 farmContext: the password is part of what OWUI runs with, so a key change is a change', () => {
    const keyed = farm({
      id: 'k', requiresKey: true,
      extra: {
        searxngUrl: 'http://10.0.0.5:8081', ttsUrl: 'http://10.0.0.5:8880/v1', ttsVoice: null, ttsModel: null,
        extract: { url: 'http://10.0.0.5:8890', key: 'ocr' }, backend: { contextPerSlot: 16384 },
      },
    });
    const withKey = FS.farmContext(keyed, 'pw-new');
    assert.deepEqual(withKey, {
      endpoint: 'http://10.0.0.5:4000/v1', key: 'pw-new', model: 'gemma4:12b', searxng: 'http://10.0.0.5:8081',
      tts: { url: 'http://10.0.0.5:8880/v1', voice: 'af_heart', model: 'kokoro' },
      extract: { url: 'http://10.0.0.5:8890', key: 'ocr' }, embed: null, stt: null, ctxPerSlot: 16384, comfyq: false,
    });
    assert.equal(FS.sameContext(withKey, FS.farmContext(keyed, 'pw-new')), true);
    assert.equal(FS.sameContext(withKey, FS.farmContext(keyed, 'pw-old')), false,
      'two farms (or two passwords) that differ only by the key used to look identical: OWUI 401-looped');
    assert.equal(FS.sameContext(withKey, null), false);
  });

  test('SA-4 persistedContext: the pin path persists EVERY cold-boot field, not just lastEndpoint', () => {
    const ctx = FS.farmContext(farm({ id: 'k', requiresKey: true, extra: { backend: { contextPerSlot: 32768 } } }), 'pw');
    const saved = FS.persistedContext(ctx);
    assert.deepEqual(Object.keys(saved).sort(), [
      'lastEndpoint', 'lastFarmComfyq', 'lastFarmCtxPerSlot', 'lastFarmEmbed', 'lastFarmExtract', 'lastFarmKey', 'lastFarmModel', 'lastFarmSearxng', 'lastFarmStt', 'lastFarmTts',
    ]);
    assert.equal(saved.lastFarmKey, 'pw');
    assert.equal(saved.lastFarmCtxPerSlot, 32768);
    // index.ts rebuilds "what OWUI runs with" from these on a cold boot; it must compare equal.
    const reboot = {
      endpoint: saved.lastEndpoint, key: saved.lastFarmKey, model: saved.lastFarmModel, searxng: saved.lastFarmSearxng,
      tts: saved.lastFarmTts, extract: saved.lastFarmExtract, embed: saved.lastFarmEmbed, stt: saved.lastFarmStt, ctxPerSlot: saved.lastFarmCtxPerSlot, comfyq: saved.lastFarmComfyq,
    };
    assert.equal(FS.sameContext(JSON.parse(JSON.stringify(reboot)), ctx), true, 'the first beacon after a relaunch is a no-op');
  });

  // 2026-10-07 (OWUI slow to load): the context was saved only when OWUI restarted, so a client that found its
  // farm during the boot never saved it — every launch waited for discovery, and one with the farm not seen yet
  // booted OWUI without it, then a second time when it came.
  test('connectPlan: a boot that found the farm saves it although OWUI already runs it; an unchanged beacon writes nothing', () => {
    const ctx = FS.farmContext(farm({
      id: 'f', extra: {
        searxngUrl: 'http://10.0.0.5:8888', ttsUrl: 'http://10.0.0.5:8880/v1',
        extract: { url: 'http://10.0.0.5:8890', key: 'ocr' }, backend: { contextPerSlot: 65536 },
      },
    }), null);
    const fresh = { autoScan: true, lastEndpoint: null, lastFarmModel: null };   // the store's defaults: nothing saved
    const first = FS.connectPlan(ctx, ctx, fresh);
    assert.equal(first.repoint, false, 'OWUI already runs this farm: no restart');
    assert.deepEqual(first.save, FS.persistedContext(ctx), 'but the next launch must boot with it');
    // The settings file as the store reads it back: the next beacon has nothing to do, so nothing is written.
    const settings = JSON.parse(JSON.stringify({ ...fresh, ...first.save }));
    assert.deepEqual(FS.connectPlan(ctx, ctx, settings), { repoint: false, save: null });
    // A cold boot runs the saved context; the farm's first beacon then changes nothing either.
    const booted = {
      endpoint: settings.lastEndpoint, key: settings.lastFarmKey, model: settings.lastFarmModel, searxng: settings.lastFarmSearxng,
      tts: settings.lastFarmTts, extract: settings.lastFarmExtract, embed: settings.lastFarmEmbed, stt: settings.lastFarmStt, ctxPerSlot: settings.lastFarmCtxPerSlot, comfyq: settings.lastFarmComfyq,
    };
    assert.deepEqual(FS.connectPlan(ctx, booted, settings), { repoint: false, save: null });
    // The farm serves another model: OWUI restarts and the settings follow.
    const plan = FS.connectPlan({ ...ctx, model: 'Qwen3.6' }, booted, settings);
    assert.equal(plan.repoint, true);
    assert.equal(plan.save && plan.save.lastFarmModel, 'Qwen3.6');
    // A boot with no farm at all (OWUI runs without one): restart, and save.
    assert.equal(FS.connectPlan(ctx, null, fresh).repoint, true);
  });

  // ---------------------------------------------------------------- SA-3: the host does not flip
  test('SA-3 Discovery: a farm seen as a beacon AND as an added hostname keeps one host', () => {
    const d = new Discovery({ autoScan: false, scanRange: { base: '10.0', third: [0, 0], fourth: [1, 1] } });
    const snap = { v: 1, id: 'studio', name: 'Studio', proxyPort: 4000, httpPort: 41997, healthy: true, models: [] };
    const hosts = [];
    for (let i = 0; i < 6; i++) {
      d.merge({ ...snap, ts: i }, i % 2 ? 'studio.local' : '10.0.0.5', i % 2 ? 'added' : 'beacon');
      hosts.push(d.getFarms()[0]._host);
    }
    assert.deepEqual([...new Set(hosts)], ['10.0.0.5'], `the endpoint host alternated: ${hosts.join(' → ')}`);
    assert.equal(d.getFarms()[0].ts, 4, 'the snapshot is the recorded host\'s: a sighting from another host says only that the farm is alive');

    // The first host goes quiet (no sighting under it for longer than STALE_MS): adopt the other one.
    d.peers.get('studio').hostSeen -= 60_000;
    d.merge({ ...snap, ts: 6 }, 'studio.local', 'added');
    assert.equal(d.getFarms()[0]._host, 'studio.local');
    assert.equal(d.getFarms()[0].ts, 6, 'its snapshot comes with it');
    assert.equal(d.getFarms()[0]._source, 'added', 'the source travels with the host it describes');
    d.merge({ ...snap, ts: 7 }, '10.0.0.5', 'beacon');
    assert.equal(d.getFarms()[0]._host, 'studio.local', 'and now THAT host is the sticky one');
  });

  // The sweep's range when none is saved (discovery.md ▸ Fallbacks): this computer's own subnet, whole; on a computer
  // with no IPv4 address of its own, 192.168.1.1–254. The office's /23 (10.10.16.x and 10.10.17.x, where beacons do
  // not cross) must come out as both thirds, or a farm on the other half is never swept.
  test('Discovery: the sweep\'s range with none saved is this computer\'s subnet, else 192.168.1.1–254', () => {
    const osMod = require('os');
    const was = osMod.networkInterfaces;
    try {
      osMod.networkInterfaces = () => ({});
      assert.deepEqual(new Discovery({ autoScan: false }).getScanRange(), { base: '192.168.1', third: [1, 1], fourth: [1, 254] },
        'no IPv4 address of its own: the common home range');
      osMod.networkInterfaces = () => ({
        lo: [{ family: 'IPv4', internal: true, address: '127.0.0.1', netmask: '255.0.0.0' }],
        eth: [{ family: 'IPv6', internal: false, address: 'fe80::1', netmask: 'ffff:ffff:ffff:ffff::' },
          { family: 'IPv4', internal: false, address: '10.10.17.145', netmask: '255.255.254.0' }],
      });
      assert.deepEqual(new Discovery({ autoScan: false }).getScanRange(), { base: '10.10', third: [16, 17], fourth: [1, 254] },
        'a /23: both halves, loopback and IPv6 left out');
      osMod.networkInterfaces = () => ({ wifi: [{ family: 'IPv4', internal: false, address: '192.168.4.37', netmask: '255.255.255.0' }] });
      assert.deepEqual(new Discovery({ autoScan: false }).getScanRange(), { base: '192.168', third: [4, 4], fourth: [1, 254] },
        'a /24: its own third, every host but .0 and .255');
    } finally { osMod.networkInterfaces = was; }
  });

  // Recheck: a farm the beacon saw first keeps the beacon's record (SA-3), so an added entry that
  // reaches it never marked it 'added' — and prune() dropped it once it went quiet for DROP_MS.
  test('Discovery.prune keeps a farm the user added even when the beacon saw it first', () => {
    const d = new Discovery({ autoScan: false, manualPeers: ['studio.local'], scanRange: { base: '10.0', third: [0, 0], fourth: [1, 1] } });
    const snap = { v: 1, id: 'studio', name: 'Studio', proxyPort: 4000, httpPort: 41997, healthy: true, models: [] };
    d.merge({ ...snap }, '10.0.0.5', 'beacon');
    d.merge({ ...snap }, 'studio.local', 'added');
    assert.equal(d.getFarms()[0]._source, 'beacon', 'the record still describes the beacon host (SA-3)');
    d.peers.get('studio').lastSeen -= 10 * 60_000;       // silent for ten minutes
    d.prune();
    assert.equal(d.getFarms().length, 1, 'kept: the user added it');
    d.removeManualPeer('studio.local');
    d.prune();
    assert.equal(d.getFarms().length, 0, 'once the entry is removed, a silent farm is dropped as before');
  });

  // Multi-user 1.6: whether THIS client holds a seat comes only from a unicast /lol/self (the farm sees our IP there);
  // a beacon, which cannot know, must not erase it every 5 s between two 2 s active polls.
  test('Discovery: capacity.mine — a unicast answer always says it, a beacon keeps the last unicast word', async () => {
    const http = await import('node:http');
    const answers = [{ seatsUsed: 2, slots: 2, mine: true }, { seatsUsed: 2, slots: 2 }];
    const server = http.createServer((_req, res) => { res.end(JSON.stringify({ v: 1, id: 'studio', name: 'Studio', proxyPort: 4000, httpPort: 41997, healthy: true, models: [], capacity: answers.shift() })); });
    await new Promise((r) => server.listen(0, '127.0.0.1', () => r(undefined)));
    try {
      const port = /** @type {any} */ (server.address()).port;
      const d = new Discovery({ autoScan: false, scanRange: { base: '10.0', third: [0, 0], fourth: [1, 1] } });
      const ours = await d.fetchSelf('127.0.0.1', port, 1500);
      assert.equal(ours.capacity.mine, true);
      const older = await d.fetchSelf('127.0.0.1', port, 1500);
      assert.equal(older.capacity.mine, false, 'a farm that does not say (older, or not ours) is a definite no');
      const beacon = { v: 1, id: 'studio', name: 'Studio', proxyPort: 4000, httpPort: 41997, healthy: true, models: [] };
      d.merge(ours, '10.0.0.5', 'beacon');
      d.merge({ ...beacon, capacity: { seatsUsed: 2, slots: 2 } }, '10.0.0.5', 'beacon');
      assert.equal(d.getFarms()[0].capacity.mine, true, 'the beacon keeps the unicast answer');
      assert.equal(d.getFarms()[0].capacity.seatsUsed, 2, 'and still refreshes the counts');
      d.merge(older, '10.0.0.5', 'beacon');
      assert.equal(d.getFarms()[0].capacity.mine, false, 'the next unicast answer wins');
      d.merge({ ...beacon, capacity: { seatsUsed: 1, slots: 2 } }, '10.0.0.5', 'beacon');
      assert.equal(d.getFarms()[0].capacity.mine, false);
    } finally { server.close(); }
  });

  test('SA-5 Discovery.notify() re-sends the list (the popover re-marks the pin at once)', () => {
    const d = new Discovery({ autoScan: false, scanRange: { base: '10.0', third: [0, 0], fourth: [1, 1] } });
    let n = 0;
    d.on('farms', () => { n++; });
    d.notify();
    assert.equal(n, 1);
  });

  // ---------------------------------------------------------------- SA-2: HF_HUB_OFFLINE really turns on
  test('SA-2 hfModelsCached: MiniLM in the HF hub, Whisper under DATA_DIR/cache/whisper/models', () => {
    const home = tempDir('home');
    const data = tempDir('data');
    const env = {};
    const hub = path.join(home, '.cache', 'huggingface', 'hub');
    assert.equal(CB.hfHubDir(env, home), hub);
    assert.equal(CB.hfModelsCached(data, env, home), false, 'nothing cached');

    seedHf(hub, MINILM);
    assert.equal(CB.hfModelsCached(data, env, home), false, 'MiniLM alone is not enough');
    seedHf(hub, WHISPER);
    assert.equal(CB.hfModelsCached(data, env, home), false,
      'Whisper in the HUB is where the old check looked — OWUI 0.10.2 never puts it there');
    seedHf(path.join(data, 'cache', 'whisper', 'models'), WHISPER);
    assert.equal(CB.hfModelsCached(data, env, home), true, 'both where OWUI actually loads them from');
    assert.equal(CB.hfModelsCached(tempDir('fresh'), env, home), false,
      'a "Start fresh" data folder stays online until Whisper is fetched into it');

    // The cache location follows huggingface_hub's own resolution order.
    const other = tempDir('hfhome');
    assert.equal(CB.hfHubDir({ HF_HOME: other }, home), path.join(other, 'hub'));
    assert.equal(CB.hfHubDir({ HF_HOME: other, HF_HUB_CACHE: '/x/hub' }, home), '/x/hub');
    assert.equal(CB.hfModelsCached(data, { HF_HOME: other }, home), false, 'MiniLM is not in THAT hub');
    seedHf(path.join(other, 'hub'), MINILM);
    assert.equal(CB.hfModelsCached(data, { HF_HOME: other }, home), true);
  });

  test('SA-2 buildSidecarEnv: HF_HUB_OFFLINE=1 once both models are cached, else the etag timeout', async () => {
    const hfHome = tempDir('hfenv');
    const data = tempDir('dataenv');
    await withEnv({ HF_HOME: hfHome, HF_HUB_CACHE: undefined, SENTENCE_TRANSFORMERS_HOME: undefined, WHISPER_MODEL_DIR: undefined }, () => {
      const before = CB.buildSidecarEnv({ endpoint: null, dataDir: data });
      assert.equal(before.HF_HUB_OFFLINE, undefined);
      assert.equal(before.HF_HUB_ETAG_TIMEOUT, '2');
      seedHf(path.join(hfHome, 'hub'), MINILM);
      seedHf(path.join(data, 'cache', 'whisper', 'models'), WHISPER);
      const after = CB.buildSidecarEnv({ endpoint: null, dataDir: data });
      assert.equal(after.HF_HUB_OFFLINE, '1');
      assert.equal(after.HF_HUB_ETAG_TIMEOUT, undefined);
      assert.equal(after.DATA_DIR, data);
    });
  });

  // 2026-10-07: until Whisper was cached (first use of OWUI's mic) every boot asked huggingface.co for MiniLM's latest
  // revision with no timeout — 21 s per boot where that site is silently blocked; the etag timeout never covered it.
  test('buildSidecarEnv: OWUI never asks huggingface.co for a newer MiniLM at boot, cached or not', async () => {
    const data = tempDir('noupdate');
    await withEnv({ HF_HOME: tempDir('hfempty'), HF_HUB_CACHE: undefined, SENTENCE_TRANSFORMERS_HOME: undefined, WHISPER_MODEL_DIR: undefined }, () => {
      const env = CB.buildSidecarEnv({ endpoint: 'http://10.0.0.5:4000/v1', dataDir: data });
      assert.equal(env.HF_HUB_OFFLINE, undefined, 'nothing cached: the hub stays reachable for the first downloads');
      assert.equal(env.RAG_EMBEDDING_MODEL_AUTO_UPDATE, 'false');
    });
  });

  // 2026-10-08 (the embeddings study reproduced it with the bundled sidecar): a first download cut off half-way left a
  // snapshot with some files; asked locally, huggingface_hub hands it back and OWUI failed to load MiniLM at every boot
  // after, so every upload failed. "Cached" now follows refs/main to the folder the hub hands back and needs every file.
  test('a model downloaded half-way, or damaged, is not cached: judged on the snapshot refs/main points at', () => {
    const state = (/** @type {(hub:string)=>void} */ seed) => { const home = tempDir('st'); seed(path.join(home, '.cache', 'huggingface', 'hub')); return CB.miniLmState({}, home); };
    assert.equal(state(() => {}), 'missing');
    // The exact state a first download cut off at the weights left (reproduced with the sidecar's own downloader).
    assert.equal(state((hub) => seedHf(hub, MINILM, ['modules.json', 'config_sentence_transformers.json', 'README.md', 'sentence_bert_config.json', 'config.json', '1_Pooling/config.json'])), 'partial');
    // The hub writes refs/main and the empty snapshot folder before the first byte.
    assert.equal(state((hub) => seedHf(hub, MINILM, [])), 'partial', 'cut off on the very first file');
    assert.equal(state((hub) => seedHf(hub, MINILM)), 'cached');
    assert.equal(state((hub) => seedHf(hub, MINILM, undefined, { ref: false })), 'missing', 'no ref: the hub finds nothing locally');
    assert.equal(state((hub) => { seedHf(hub, MINILM, undefined, { rev: 'old' }); seedHf(hub, MINILM, ['config.json'], { rev: 'new' }); }), 'partial',
      'a whole old revision does not count: the hub hands back the one refs/main names');
    // Each needed file, left out in turn (the other half of an [a, b] pair still counts).
    for (const repo of [MINILM, WHISPER]) {
      for (const need of HF_NEEDS[repo]) {
        for (const pick of [need].flat()) {
          const files = HF_NEEDS[repo].filter((x) => x !== need).map((x) => [x].flat()[0]);
          const other = [need].flat().find((x) => x !== pick);
          const home = tempDir('loo'); const data = tempDir('lood');
          const hub = path.join(home, '.cache', 'huggingface', 'hub');
          const wdir = path.join(data, 'cache', 'whisper', 'models');
          seedHf(hub, MINILM, repo === MINILM ? files : undefined);
          seedHf(wdir, WHISPER, repo === WHISPER ? files : undefined);
          assert.equal(CB.hfModelsCached(data, {}, home), false, `${repo} without ${[need].flat().join(' or ')} is not cached`);
          if (other) {
            seedHf(repo === MINILM ? hub : wdir, repo, [...files, other]);
            assert.equal(CB.hfModelsCached(data, {}, home), true, `${repo} with ${other} in place of ${pick} is cached`);
          }
        }
      }
    }
    // A dangling link in the snapshot (hub 1.33's whole-repository download on a cache with symlinks).
    const home = tempDir('dang');
    const snap = seedHf(path.join(home, '.cache', 'huggingface', 'hub'), MINILM);
    fs.mkdirSync(path.join(snap, 'onnx'));
    let linked = true;
    try { fs.symlinkSync(path.join(home, 'no-such-blob'), path.join(snap, 'onnx', 'model_qint8_avx512.onnx'), 'file'); }
    catch { linked = false; }   // Windows without the symlink right: the copy layout has no links to dangle
    if (linked) assert.equal(CB.miniLmState({}, home), 'partial', 'a dangling link: the hub refuses the snapshot');
    // SENTENCE_TRANSFORMERS_HOME wins over the hub, as for OWUI.
    const st = tempDir('sthome');
    seedHf(st, MINILM);
    assert.equal(CB.miniLmState({ SENTENCE_TRANSFORMERS_HOME: st }, tempDir('emptyhome')), 'cached');
  });

  test('repairMiniLm: a half MiniLM is removed before the start (snapshots and the file list, never the bytes); OWUI still never asks for updates', async () => {
    const home = tempDir('rephome');
    const repo = path.join(home, '.cache', 'huggingface', 'hub', MINILM);
    assert.equal(CB.repairMiniLm({}, home), null, 'missing: nothing to do');
    seedHf(path.dirname(repo), MINILM);
    assert.equal(CB.repairMiniLm({}, home), null, 'whole: left alone');
    fs.rmSync(path.join(repo, 'snapshots', '0123abcd', 'model.safetensors'));
    for (const d of ['blobs', 'trees']) { fs.mkdirSync(path.join(repo, d), { recursive: true }); fs.writeFileSync(path.join(repo, d, 'x'), '1'); }
    assert.match(String(CB.repairMiniLm({}, home)), /removed a half-downloaded/);
    assert.equal(fs.existsSync(path.join(repo, 'snapshots')), false);
    assert.equal(fs.existsSync(path.join(repo, 'trees')), false, 'the hub\'s file list would refuse the new 11-file snapshot');
    assert.equal(fs.existsSync(path.join(repo, 'blobs', 'x')), true, 'downloaded bytes are kept');
    assert.equal(CB.miniLmState({}, home), 'missing', 'so OWUI\'s loader fetches it again');
    // A WHOLE snapshot damaged only by a dangling link and the hub's file list (hub 1.33's whole-repository
    // download): the cheap repair keeps it, so it still loads from disk offline (measured: healthy at 11.3 s).
    const home3 = tempDir('gentle');
    const repo3 = path.join(home3, '.cache', 'huggingface', 'hub', MINILM);
    const snap3 = seedHf(path.dirname(repo3), MINILM);
    fs.mkdirSync(path.join(repo3, 'trees'), { recursive: true }); fs.writeFileSync(path.join(repo3, 'trees', 'list'), '[]');
    fs.mkdirSync(path.join(snap3, 'onnx'));
    let linked = true;
    try { fs.symlinkSync(path.join(repo3, 'blobs', 'gone'), path.join(snap3, 'onnx', 'model_qint8_arm64.onnx'), 'file'); } catch { linked = false; }
    if (linked) {
      assert.equal(CB.miniLmState({}, home3), 'partial');
      assert.match(String(CB.repairMiniLm({}, home3)), /broken link/);
      assert.equal(CB.miniLmState({}, home3), 'cached', 'kept, and whole');
      assert.equal(fs.existsSync(path.join(snap3, 'model.safetensors')), true);
      assert.equal(fs.existsSync(path.join(repo3, 'trees')), false);
    }
    // The env never turns OWUI's update back on: a whole-repository download (0.94 GB) is what broke caches.
    const hfHome = tempDir('repenv');
    await withEnv({ HF_HOME: hfHome, HF_HUB_CACHE: undefined, SENTENCE_TRANSFORMERS_HOME: undefined, WHISPER_MODEL_DIR: undefined }, () => {
      seedHf(path.join(hfHome, 'hub'), MINILM, ['config.json']);
      assert.equal(CB.buildSidecarEnv({ endpoint: null, dataDir: tempDir('repdata') }).RAG_EMBEDDING_MODEL_AUTO_UPDATE, 'false');
    });
  });

  // 2026-10-08: with MiniLM not on disk and huggingface.co silent (a closed LAN), the hub's retries held OWUI's boot
  // 123-466 s, past the 180 s wait. sidecar.ts asks once with hubAnswers() and starts that launch offline.
  test('hubAnswers: any HTTP answer is an answer; silence or a closed port is not, within the limit', async () => {
    const http = await import('node:http');
    const listen = (/** @type {import('node:http').RequestListener} */ fn) => new Promise((res) => { const s = http.createServer(fn); s.listen(0, '127.0.0.1', () => res(s)); });
    /** @type {any} */ const ok = await listen((_q, r) => { r.writeHead(404); r.end(); });
    /** @type {any} */ const mute = await listen(() => { /* never answers */ });
    try {
      assert.equal(await CB.hubAnswers(`http://127.0.0.1:${ok.address().port}/x`, 2000), true, 'a 404 still means the site answers');
      const t0 = Date.now();
      assert.equal(await CB.hubAnswers(`http://127.0.0.1:${mute.address().port}/x`, 300), false);
      assert.ok(Date.now() - t0 < 2000, 'gives up at its limit');
      const closed = ok.address().port; await new Promise((r) => ok.close(r));
      assert.equal(await CB.hubAnswers(`http://127.0.0.1:${closed}/x`, 2000), false, 'nothing listening');
      // The probe goes through the fetch it is given (sidecar.ts: Electron's net.fetch, which uses the system
      // proxy as the hub does) — Node's own fetch ignores proxies, and a proxy-only network then never got MiniLM.
      /** @type {string[]} */ const seen = [];
      assert.equal(await CB.hubAnswers('https://hub.example/x', 500, async (/** @type {string} */ u) => { seen.push(u); return {}; }), true);
      assert.deepEqual(seen, ['https://hub.example/x']);
      assert.equal(await CB.hubAnswers('https://hub.example/x', 500, async () => { throw new Error('ENOTFOUND'); }), false);
      // Behind an env proxy (which the hub's httpx uses) there is no probe at all: the launch stays online.
      assert.equal(CB.envProxy({ HTTPS_PROXY: 'http://proxy:3128' }), true);
      assert.equal(CB.envProxy({ http_proxy: 'http://proxy:3128' }), true);
      assert.equal(CB.envProxy({}), false);
    } finally { mute.closeAllConnections?.(); mute.close(); try { ok.close(); } catch { /* closed */ } }
  });

  test('decision 9 buildSidecarEnv: OWUI\'s background tasks answer without thinking; chats are untouched', () => {
    const env = CB.buildSidecarEnv({ endpoint: 'http://10.0.0.5:4000/v1', dataDir: tempDir('tasks') });
    // OWUI 0.11.4 copies these onto the title and web-search-query requests (routers/tasks.py
    // apply_task_model_params); a set value replaces the title's own max_tokens 1000, hence restated.
    assert.deepEqual(JSON.parse(env.TASK_MODEL_PARAMS), { chat_template_kwargs: { enable_thinking: false }, think: false, max_tokens: 1000 });
    assert.equal(env.DEFAULT_MODEL_PARAMS, undefined, 'a chat keeps thinking');
  });

  test('documents: a whole document goes at the end of the system message, the same each turn; retrieval mode keeps its passages by the question (CONTEXT_128K_PLAN step 3)', () => {
    const rag = (/** @type {number|undefined} */ contextPerSlot) => {
      const env = CB.buildSidecarEnv({ endpoint: 'http://10.0.0.5:4000/v1', dataDir: tempDir('ragmode'), contextPerSlot });
      return [env.RAG_FULL_CONTEXT, env.RAG_SYSTEM_CONTEXT];
    };
    assert.deepEqual(rag(131072), ['true', 'true'], '128k: whole documents, read once per chat');
    assert.deepEqual(rag(undefined), ['true', 'true'], 'a farm that does not say its context: whole documents, as before');
    assert.deepEqual(rag(16384), ['false', 'false'], '16k: passages, which change with each question, stay out of the system message');
    // Below, Open WebUI's own limit (50,000 characters whole) would fill the farm's room with one file (docs/spike/runs/owui_small_farm_check.sh).
    const whole = (/** @type {number|undefined} */ contextPerSlot) => CB.buildSidecarEnv({ endpoint: 'http://10.0.0.5:4000/v1', dataDir: tempDir('ragwhole'), contextPerSlot }).FULL_TEXT_THRESHOLD;
    assert.deepEqual([whole(8192), whole(16384), whole(24576), whole(undefined)], ['8000', '8000', undefined, undefined]);
    // 64k → 128k changes nothing Open WebUI is launched with: no restart (sidecar.ts repoint compares the env).
    const same = tempDir('ragsame');
    const env = (/** @type {number} */ c) => CB.buildSidecarEnv({ endpoint: 'http://10.0.0.5:4000/v1', dataDir: same, contextPerSlot: c });
    assert.deepEqual(env(65536), env(131072));
  });

  // ---------------------------------------------------------------- speech to text on the farm (2026-10-09)
  test('speech to text: a farm advertising stt → OWUI\'s microphone and Call mode transcribe there, with the server and model the farm names', () => {
    const sttEnv = (/** @type {Record<string,string>} */ env) => Object.fromEntries(Object.entries(env).filter(([k]) => /^AUDIO_STT_/.test(k)));
    const base = { endpoint: 'http://10.0.0.5:4000/v1', dataDir: tempDir('stt') };
    // OWUI 0.11.4 posts {base}/audio/transcriptions and trims no slash: the base ends in /v1, once.
    assert.deepEqual(sttEnv(CB.buildSidecarEnv({ ...base, stt: { url: 'http://10.0.0.5:8892/', key: 'sk', model: 'large-v3-turbo' } })), {
      AUDIO_STT_ENGINE: 'openai', AUDIO_STT_OPENAI_API_BASE_URL: 'http://10.0.0.5:8892/v1', AUDIO_STT_OPENAI_API_KEY: 'sk', AUDIO_STT_MODEL: 'large-v3-turbo',
    });
    assert.deepEqual(sttEnv(CB.buildSidecarEnv({ ...base, stt: null })), { AUDIO_STT_ENGINE: '' }, 'no farm STT: the local faster-whisper, as before');
    assert.equal(CB.buildSidecarEnv({ ...base, stt: null }).WHISPER_MODEL, 'base');
    assert.equal(CB.buildSidecarEnv(base).AUDIO_TTS_SPLIT_ON, 'punctuation', 'Call mode speaks a reply sentence by sentence');
    // From the snapshot: the key is fetched on a farm with a password; a farm up to farm-v0.0.44 names no model.
    const f = farm({ id: 's', extra: { stt: { url: 'http://h:8892', key: 'sk' } } });
    assert.deepEqual(FS.farmContext(f, null).stt, { url: 'http://h:8892', key: 'sk', model: 'whisper-1' });
    assert.deepEqual(FS.farmContext(farm({ id: 's', extra: { stt: { url: 'http://h:8892', key: 'sk', model: 'small' } } }), null).stt.model, 'small');
    assert.equal(FS.farmContext(farm({ id: 's', extra: { stt: { url: 'http://h:8892', key: null, keyId: 'ab12cd34' } } }), 'pw').stt, null, 'no key yet: not used');
    assert.deepEqual(FS.persistedContext(FS.farmContext(f, null)).lastFarmStt, { url: 'http://h:8892', key: 'sk', model: 'whisper-1' }, 'a cold launch boots OWUI with it once');
    const keyed = farm({ id: 'k', requiresKey: true, extra: { stt: { url: 'http://h:8892', key: null, keyId: 'ab12cd34' } } });
    const known = { url: 'http://h:8892', key: 'sk', model: 'small' };
    assert.deepEqual(FS.keepPending(FS.farmContext(keyed, 'pw'), keyed, { stt: known }).stt, known, 'a pending key fetch keeps what OWUI runs with');
    assert.ok(FS.PLUGIN_KEYS.includes('stt'));
    // Every path that starts OWUI carries it (a crash restart and the repoint read launchOpts).
    const src = fs.readFileSync(path.join(SRC, 'sidecar.ts'), 'utf8');
    assert.ok(/embed: this\.embed, stt: this\.stt, contextPerSlot/.test(src) && /JSON\.stringify\(stt\) === JSON\.stringify\(this\.stt\)/.test(src));
  });

  // ---------------------------------------------------------------- SA-1: a crash restart keeps every field
  // ---------------------------------------------------------------- document search on the farm (owner, 2026-10-08)
  const EG2 = 'embeddinggemma-2/768/v1';
  const farmEmbed = { url: 'http://10.0.0.5:8894', key: 'ek', contract: EG2 };
  const ragEnv = (/** @type {Record<string,string>} */ env) => Object.fromEntries(Object.entries(env).filter(([k]) => /^RAG_(EMBEDDING|OPENAI)_/.test(k) && k !== 'RAG_EMBEDDING_MODEL_AUTO_UPDATE'));

  test('document search: a farm offering a contract this client knows → Open WebUI embeds there, with the model, prefixes and batches', () => {
    const data = tempDir('emb-env');
    const env = CB.buildSidecarEnv({ endpoint: 'http://10.0.0.5:4000/v1', dataDir: data, apiKey: 'farm-pw', embed: farmEmbed });
    assert.deepEqual(ragEnv(env), {
      RAG_EMBEDDING_ENGINE: 'openai',
      RAG_EMBEDDING_MODEL: 'embeddinggemma-2',
      RAG_OPENAI_API_BASE_URL: 'http://10.0.0.5:8894/v1',
      RAG_OPENAI_API_KEY: 'ek',
      RAG_EMBEDDING_QUERY_PREFIX: 'task: search result | query: ',
      RAG_EMBEDDING_CONTENT_PREFIX: 'title: none | text: ',
      RAG_EMBEDDING_BATCH_SIZE: '32',
      RAG_EMBEDDING_CONCURRENT_REQUESTS: '2',
      RAG_EMBEDDING_TIMEOUT: '300',
    });
    assert.notEqual(env.RAG_OPENAI_API_BASE_URL, env.OPENAI_API_BASE_URL, 'never the chat address (Open WebUI\'s fallback for an unset one)');
    assert.notEqual(env.RAG_OPENAI_API_KEY, 'farm-pw', 'the plugin\'s key, never the farm password');
    // The env changes only with the farm's service: the same farm gives the same env (repoint keeps OWUI running).
    assert.deepEqual(CB.buildSidecarEnv({ endpoint: 'http://10.0.0.5:4000/v1', dataDir: data, apiKey: 'farm-pw', embed: { ...farmEmbed } }), env);
    // A farm without it, a contract this client does not know, or no key yet: MiniLM as before (nothing set).
    for (const embed of [null, { ...farmEmbed, contract: 'other-model/1024/v1' }, { ...farmEmbed, key: '' }]) {
      assert.deepEqual(ragEnv(CB.buildSidecarEnv({ endpoint: 'http://10.0.0.5:4000/v1', dataDir: tempDir('emb-mini'), embed })), {}, JSON.stringify(embed));
    }
  });

  // 2027-01-02, on GitHub's Intel Mac with the published chat engine: loading MiniLM ended Open WebUI's start, so with no farm, or a farm without document search, LOL Chat never opened.
  test('document search: on an Intel Mac Open WebUI never loads its own model, which would end its start; documents wait for a farm that indexes them', () => {
    assert.deepEqual([CB.miniLmRuns('darwin', 'x64'), CB.miniLmRuns('darwin', 'arm64'), CB.miniLmRuns('win32', 'x64'), CB.miniLmRuns('linux', 'x64')], [false, true, true, true]);
    const data = tempDir('emb-intel');
    for (const endpoint of [null, 'http://10.0.0.5:4000/v1']) {
      const env = CB.buildSidecarEnv({ endpoint, dataDir: data, apiKey: 'farm-pw', embed: null }, false);
      assert.equal(env.RAG_EMBEDDING_ENGINE, 'openai', 'any engine but its own: that one is imported at the start');
      assert.equal(env.RAG_OPENAI_API_BASE_URL, CB.NO_EMBEDDING_URL, 'and it points nowhere: no text leaves');
      assert.ok(env.RAG_EMBEDDING_MODEL && env.RAG_OPENAI_API_KEY && env.RAG_OPENAI_API_KEY !== 'farm-pw');
    }
    assert.equal(CB.folderContract(data), null, 'the folder is not bound to anything');
    const farm = { endpoint: 'http://10.0.0.5:4000/v1', dataDir: data, embed: farmEmbed };
    assert.deepEqual(CB.buildSidecarEnv(farm, false), CB.buildSidecarEnv(farm, true), 'with a farm that indexes documents: as on any computer');
    const src = fs.readFileSync(new URL('../../../src/main/sidecar.ts', import.meta.url), 'utf8');
    assert.ok(/noContract && !miniLmRuns\(\) && this\.endpoint \? INTEL_MAC_NOTICE/.test(src), 'and the person is told why a document fails');
  });

  test('document search: a data folder adopts its contract once, and never goes back to MiniLM', () => {
    const data = tempDir('emb-marker');
    assert.equal(CB.folderContract(data), null, 'a new folder is on MiniLM');
    assert.equal(CB.adoptEmbedding(data, null), null, 'a farm without document search changes nothing');
    assert.equal(CB.folderContract(data), null);
    assert.equal(CB.adoptEmbedding(data, { ...farmEmbed, contract: 'unknown/1/v1' }), null, 'nor one this client does not know');
    assert.equal(CB.adoptEmbedding(data, farmEmbed), 'fresh', 'no vectors yet: nothing to reindex');
    assert.equal(CB.folderContract(data), EG2);
    assert.equal(JSON.parse(fs.readFileSync(path.join(data, CB.EMBEDDING_MARKER), 'utf8')).contract, EG2, 'kept in DATA_DIR, which moves with the folder');
    assert.equal(CB.adoptEmbedding(data, farmEmbed), null, 'once');
    // Back on a farm without it: the engine stays the farm's model, pointed where nothing listens.
    const env = CB.buildSidecarEnv({ endpoint: 'http://10.0.0.6:4000/v1', dataDir: data, apiKey: 'pw', embed: null });
    assert.equal(env.RAG_EMBEDDING_ENGINE, 'openai', 'never MiniLM again: mixed vectors would make old documents unsearchable');
    assert.equal(env.RAG_EMBEDDING_MODEL, 'embeddinggemma-2');
    assert.equal(env.RAG_OPENAI_API_BASE_URL, CB.NO_EMBEDDING_URL);
    assert.equal(CB.NO_EMBEDDING_URL, 'http://127.0.0.1:0/v1', 'port 0: no program can listen there, nothing leaves this computer');
    assert.notEqual(env.RAG_OPENAI_API_KEY, 'pw');
    assert.equal(CB.embeddingBlocked(data, null), true);
    assert.equal(CB.embeddingBlocked(data, farmEmbed), false);
    assert.equal(CB.embeddingBlocked(tempDir('emb-free'), null), false, 'a folder on MiniLM is never blocked');
    // A contract written by a newer client: still never MiniLM.
    const newer = tempDir('emb-newer');
    fs.writeFileSync(path.join(newer, CB.EMBEDDING_MARKER), JSON.stringify({ contract: 'embeddinggemma-3/1024/v1' }));
    const envNewer = CB.buildSidecarEnv({ endpoint: null, dataDir: newer, embed: farmEmbed });
    assert.deepEqual([envNewer.RAG_EMBEDDING_ENGINE, envNewer.RAG_EMBEDDING_MODEL, envNewer.RAG_OPENAI_API_BASE_URL], ['openai', 'embeddinggemma-3/1024/v1', CB.NO_EMBEDDING_URL]);
    // A folder MiniLM had indexed (Chroma keeps a folder per collection) is told to Reindex.
    const old = tempDir('emb-old');
    fs.mkdirSync(path.join(old, 'vector_db', '3c9a0f1e-collection'), { recursive: true });
    fs.writeFileSync(path.join(old, 'vector_db', 'chroma.sqlite3'), '');
    assert.equal(CB.adoptEmbedding(old, farmEmbed), 'reindex');
    const empty = tempDir('emb-empty');
    fs.mkdirSync(path.join(empty, 'vector_db'), { recursive: true });
    fs.writeFileSync(path.join(empty, 'vector_db', 'chroma.sqlite3'), '');
    assert.equal(CB.adoptEmbedding(empty, farmEmbed), 'fresh', 'a store with no collection: nothing to reindex');
  });

  test('document search: a folder on the farm\'s model goes hub-offline on Whisper alone, and skips the MiniLM repair and probe', async () => {
    const hf = tempDir('emb-hf');
    const data = tempDir('emb-hfdata');
    seedHf(path.join(data, 'cache', 'whisper', 'models'), WHISPER);
    await withEnv({ HF_HOME: hf, HF_HUB_CACHE: undefined, SENTENCE_TRANSFORMERS_HOME: undefined, XDG_CACHE_HOME: undefined, WHISPER_MODEL_DIR: undefined }, () => {
      assert.equal(CB.buildSidecarEnv({ endpoint: null, dataDir: data }).HF_HUB_OFFLINE, undefined, 'on MiniLM: MiniLM is missing, stay online');
      CB.adoptEmbedding(data, farmEmbed);
      assert.equal(CB.buildSidecarEnv({ endpoint: null, dataDir: data }).HF_HUB_OFFLINE, '1', 'on the farm\'s model: Whisper is all it needs');
    });
    const src = fs.readFileSync(path.join(SRC, 'sidecar.ts'), 'utf8');
    assert.ok(/if \(onMiniLm\) \{\s*try \{ const did = repairMiniLm\(\)/.test(src), 'the MiniLM repair only for a folder still on it');
    assert.ok(/const hubOffline = onMiniLm && miniLmState\(\)/.test(src), 'and the huggingface.co probe');
    assert.ok(src.indexOf('adoptEmbedding(this.dataDir, embed)') > 0 && src.indexOf('adoptEmbedding(this.dataDir, embed)') < src.indexOf('buildSidecarEnv({ ...this.launchOpts(), embed })'), 'the marker is written before the env is built from it');
  });

  test('document search: a folder adopts the farm\'s model only once a search answered from this computer, at the right size', async () => {
    /** @type {any[]} */
    const seen = [];
    const fake = (/** @type {number} */ status, /** @type {any} */ body) => async (/** @type {string} */ u, /** @type {any} */ init) => {
      seen.push({ u, init });
      return { ok: status === 200, json: async () => body };
    };
    const vec = (/** @type {number} */ n) => ({ data: [{ embedding: Array(n).fill(0.01) }] });
    assert.equal(await CB.embedAnswers(farmEmbed, 1000, fake(200, vec(768))), true);
    assert.equal(seen[0].u, 'http://10.0.0.5:8894/v1/embeddings');
    assert.equal(seen[0].init.headers.authorization, 'Bearer ek');
    assert.deepEqual(JSON.parse(seen[0].init.body), { model: 'embeddinggemma-2', input: ['task: search result | query: ok'] }, 'one search of the word "ok", nothing else');
    assert.equal(await CB.embedAnswers(farmEmbed, 1000, fake(200, vec(384))), false, 'another size: another model');
    assert.equal(await CB.embedAnswers(farmEmbed, 1000, fake(401, { error: 'Invalid API Key' })), false, 'a wrong key');
    assert.equal(await CB.embedAnswers(farmEmbed, 1000, async () => { throw new Error('ECONNREFUSED'); }), false, 'a port a firewall closes');
    assert.equal(await CB.embedAnswers({ ...farmEmbed, contract: 'unknown/1/v1' }, 1000, fake(200, vec(768))), false);
    const src = fs.readFileSync(path.join(SRC, 'sidecar.ts'), 'utf8');
    assert.ok(/if \(embed && !folderContract\(this\.dataDir\) && embeddingContract\(this\.dataDir, embed\) && !\(await embedAnswers\(embed\)\)\)/.test(src), 'asked before the first switch only');
  });

  test('document search: the farm context carries it, a keyed farm fetches its key, and a pending fetch keeps what OWUI runs', () => {
    assert.ok(FS.PLUGIN_KEYS.includes('embed'), 'fetched from /lol/plugin-keys with the farm password');
    const open = farm({ id: 'o', extra: { embed: { url: 'http://10.0.0.5:8894', key: 'ek', model: 'embeddinggemma-2', dims: 768, contract: EG2 } } });
    assert.deepEqual(FS.farmContext(open, null).embed, farmEmbed);
    assert.equal(FS.farmContext(farm({ id: 'old' }), null).embed, null, 'an older farm: none');
    const keyed = farm({ id: 'k', requiresKey: true, extra: { embed: { url: 'http://10.0.0.5:8894', key: null, keyId: 'ab12cd34', contract: EG2 } } });
    const pending = FS.farmContext(keyed, 'pw');
    assert.equal(pending.embed, null, 'no key yet');
    assert.deepEqual(FS.keepPending(pending, keyed, { extract: null, embed: farmEmbed }).embed, farmEmbed, 'the same address: what OWUI runs is kept');
    assert.equal(FS.keepPending(pending, keyed, { extract: null, embed: { ...farmEmbed, url: 'http://other:8894' } }).embed, null);
    const got = FS.applyPluginKeys(keyed, 'pw', { sig: FS.applyPluginKeys(keyed, 'pw', undefined, 0).fetchSig, keys: { embed: 'ek' }, retryAt: 0 }, 0);
    assert.deepEqual(FS.farmContext(got.farm, 'pw').embed, farmEmbed, 'then the fetched key');
    assert.deepEqual(FS.persistedContext(FS.farmContext(open, null)).lastFarmEmbed, farmEmbed, 'saved for the next cold launch');
  });

  test('SA-1 SidecarSupervisor: a crash restart and a data-folder move relaunch with EVERY field', async () => {
    const opts = {
      endpoint: 'http://10.0.0.5:4000/v1', dataDir: tempDir('sa1'), apiKey: 'pw', defaultModel: 'gemma4:12b',
      searxngUrl: 'http://10.0.0.5:8081', tts: { url: 'http://10.0.0.5:8880/v1', voice: 'af_heart', model: 'kokoro' },
      extract: { url: 'http://10.0.0.5:8890', key: 'ocr' },
      embed: { url: 'http://10.0.0.5:8894', key: 'ek', contract: 'embeddinggemma-2/768/v1' },
      stt: { url: 'http://10.0.0.5:8892', key: 'sk', model: 'large-v3-turbo' }, contextPerSlot: 16384, comfyq: true,
    };
    const sup = new SidecarSupervisor();
    sup.on('state', () => {});
    // A sidecar command that does not exist: start() stores its inputs, reports the error, spawns nothing.
    await withEnv({ LOL_SIDECAR_CMD: path.join(tempDir('nocmd'), 'missing', 'open-webui') }, () => sup.start(opts));
    assert.equal(sup.getState().status, 'error');

    const calls = [];
    sup.start = async (/** @type {any} */ o) => { calls.push(o); };
    const child = /** @type {any} */ ({ pid: undefined });
    sup.child = child;
    sup.onChildExit(child, 1);
    assert.deepEqual(calls[0], opts, 'the crash restart dropped a field (contextPerSlot → RAG_FULL_CONTEXT=true on a 16k farm)');

    const moved = tempDir('sa1-moved');
    await sup.setDataDir(moved);
    assert.deepEqual(calls[1], { ...opts, dataDir: moved });
  });

  // ---------------------------------------------------------------- SA-6: a staged update never leaves no engine
  const live = path.join(USER_DATA, 'sidecar');
  const pending = live + '.pending';
  const resetTrees = () => { for (const d of [live, pending, live + '.old']) fs.rmSync(d, { recursive: true, force: true }); };
  const tree = (/** @type {string} */ dir, /** @type {string} */ tag) => {
    fs.mkdirSync(path.join(dir, 'python'), { recursive: true });
    fs.writeFileSync(path.join(dir, 'OPENWEBUI_VERSION'), tag);
  };
  const version = (/** @type {string} */ dir) => fs.readFileSync(path.join(dir, 'OPENWEBUI_VERSION'), 'utf8');

  test('SA-6 applyPendingSidecar: swaps the staged tree in and cleans up', () => {
    resetTrees();
    tree(live, '0.10.1');
    tree(pending, '0.10.2');
    assert.equal(SM.applyPendingSidecar(), true);
    assert.equal(version(live), '0.10.2');
    assert.equal(fs.existsSync(pending), false);
    assert.equal(fs.existsSync(live + '.old'), false);
    assert.equal(SM.applyPendingSidecar(), false, 'nothing staged: nothing to do');
  });

  test('SA-6 applyPendingSidecar: a swap that died between its renames is repaired at the next boot', () => {
    resetTrees();
    tree(live + '.old', '0.10.1');
    assert.equal(SM.applyPendingSidecar(), false);
    assert.equal(version(live), '0.10.1', 'the engine came back from live.old');
  });

  const held = process.platform === 'win32' ? test : test.skip;
  held('SA-6 applyPendingSidecar (Windows): a file held open under sidecar.pending keeps the live engine', () => {
    resetTrees();
    tree(live, '0.10.1');
    tree(pending, '0.10.2');
    fs.writeFileSync(path.join(pending, 'python', 'python.exe'), 'x');
    const fd = fs.openSync(path.join(pending, 'python', 'python.exe'), 'r');   // a compileall still running
    try {
      assert.equal(SM.applyPendingSidecar(), false);
      assert.equal(version(live), '0.10.1', 'the old code deleted this first and left NO sidecar');
      assert.equal(version(pending), '0.10.2', 'the update is kept for the next launch');
    } finally { fs.closeSync(fd); }
    assert.equal(SM.applyPendingSidecar(), true, 'and lands on the next launch');
    assert.equal(version(live), '0.10.2');
  });

  // ---------------------------------------------------------------- B-3: a dev build never checks GitHub
  test('A5 (night n° 31): the preload runs EVERY quit hook it was given, then answers done; with none, at once', async () => {
    // The page holds two apps (chat/main.mjs, computer/main.mjs); with one hook the Computer's, set last, replaced the
    // chat's and a quit saved nothing. The compiled preload, loaded under a stand-in Electron as the main frame.
    const file = path.join(SHELL, 'build', 'preload', 'index.js');
    const resolved = require.resolve('electron', { paths: [path.dirname(file)] });
    const saved = { electron: require.cache[resolved], preload: require.cache[require.resolve(file)], main: process.isMainFrame };
    /** @type {Record<string, Function>} */ const on = {};
    /** @type {string[]} */ const sent = [];
    /** @type {Record<string, any>} */ const exposed = {};
    require.cache[resolved] = /** @type {any} */ ({ id: resolved, filename: resolved, loaded: true, exports: {
      contextBridge: { exposeInMainWorld: (/** @type {string} */ n, /** @type {any} */ api) => { exposed[n] = api; }, executeInMainWorld: () => {} },
      ipcRenderer: { on: (/** @type {string} */ ch, /** @type {Function} */ fn) => { on[ch] = fn; }, send: (/** @type {string} */ ch) => { sent.push(ch); }, invoke: async () => null },
    } });
    delete require.cache[require.resolve(file)];
    /** @type {any} */ (process).isMainFrame = true;
    try {
      require(file);
      assert.equal(typeof exposed.lol.onAppQuitting, 'function');
      assert.equal(typeof on['app-quitting'], 'function', 'the main frame listens for the quit');
      await on['app-quitting']();
      assert.deepEqual(sent, ['app-quitting-done'], 'no hook: done at once');
      /** @type {string[]} */ const ran = [];
      exposed.lol.onAppQuitting(async () => { await new Promise((r) => setTimeout(r, 20)); ran.push('chat'); });
      exposed.lol.onAppQuitting(() => { ran.push('computer'); return null; });
      exposed.lol.onAppQuitting(() => { throw new Error('a hook that throws'); });
      sent.length = 0;
      await on['app-quitting']();
      assert.deepEqual(ran.sort(), ['chat', 'computer'], 'both hooks ran: one set last does not replace the other');
      assert.deepEqual(sent, ['app-quitting-done'], 'done after them all, a throwing one included');
    } finally {
      if (saved.electron) require.cache[resolved] = saved.electron; else delete require.cache[resolved];
      if (saved.preload) require.cache[require.resolve(file)] = saved.preload; else delete require.cache[require.resolve(file)];
      if (saved.main === undefined) delete /** @type {any} */ (process).isMainFrame; else /** @type {any} */ (process).isMainFrame = saved.main;
    }
  });

  test('EGRESS-02: every frame runs the preload, the door goes to the main frame alone, and the others lose WebRTC', () => {
    const preload = fs.readFileSync(path.join(SHELL, 'src', 'preload', 'index.ts'), 'utf8');
    assert.ok(preload.includes('if (process.isMainFrame === true) contextBridge.exposeInMainWorld(name, api);'), 'fails closed: only a yes opens the door');
    assert.equal((preload.match(/exposeInMainWorld/g) || []).length, 1, 'one door, behind the check');
    assert.ok(preload.includes("if (process.isMainFrame !== true) contextBridge.executeInMainWorld({ func: STRIP_WEBRTC });"));
    assert.ok(preload.includes('/^(webkit)?RTC/.test(name)'));
    const src = indexSrc();
    assert.ok(src.includes('nodeIntegrationInSubFrames: true,'), 'or an <iframe srcdoc> keeps a whole WebRTC of its own');
    assert.ok(src.includes('nodeIntegration: false,'), 'never Node in a frame');
    assert.ok(src.includes("win.webContents.setWebRTCIPHandlingPolicy('disable_non_proxied_udp');"), 'the backstop');
    assert.ok(!fs.readFileSync(path.join(SHELL, 'renderer', 'chat', 'sandbox', 'runner.html'), 'utf8').includes('webrtc \'block\''), 'measured: Chromium ignores it here, and a rule that does nothing reads as a fence');
  });

  test('EGRESS-02, the page check\'s window (no preload): WebRTC taken away in every frame, the same UDP backstop (review 2026-12-16), and no dialog (2026-12-08)', () => {
    // Harness k32 fails without the first (a TURN connection got out); nothing else shows the second, which is there
    // for whatever slips past the first (night n° 48: k32 passed with it removed).
    const src = fs.readFileSync(path.join(SHELL, 'src', 'main', 'pageCheck.ts'), 'utf8');
    assert.ok(/'window\.print = function \(\) \{\}; for \(const n of Object\.getOwnPropertyNames\(window\)\) \{ if \(\/\^\(webkit\)\?RTC\|\^WebTransport\/\.test\(n\)\) delete window\[n\]; \}'/.test(src), 'every new document loses RTCPeerConnection and its kin, and WebTransport');
    assert.ok(src.includes("'Page.addScriptToEvaluateOnNewDocument', { source: NO_PRINT_NO_RTC }"), 'in every frame, a fresh iframe\'s too');
    assert.ok(src.includes("wc.setWebRTCIPHandlingPolicy('disable_non_proxied_udp');"), 'the backstop');
    // And no dialog on the screen (2026-12-08: a page's print() held Electron's main process, and the check never ended).
    // The print() above is the other half; the eight page cases of that day are run by hand, not by a test (night n° 48).
    assert.ok(/webPreferences: \{[^}]*disableDialogs: true/.test(src), 'its window shows no dialog');
  });

  test('PIN-1 + PIN-2: the bundle caps PyAV and decodes a recording, and a rebuilt bundle of the same Open WebUI is offered', () => {
    const REPO = path.join(SHELL, '..');
    const build = fs.readFileSync(path.join(REPO, 'sidecar', 'build-sidecar.mjs'), 'utf8');
    assert.ok(build.includes("'faster-whisper', 'av<19'], {"), 'PyAV 19 dropped what faster-whisper 1.2.1 passes');
    assert.ok(build.includes("execFileSync(py, ['-c', DECODE_CHECK]"), 'the build proves a decode');
    assert.ok(build.includes("path.join(__dirname, 'BUNDLE_REV'), path.join(outDir, 'BUNDLE_REV')"));
    assert.match(fs.readFileSync(path.join(REPO, 'sidecar', 'BUNDLE_REV'), 'utf8'), /^[0-9]+\n$/);
    assert.ok(fs.readFileSync(path.join(REPO, '.github', 'workflows', 'release.yml'), 'utf8').includes('"bundleRev":"%s"'));
    assert.equal(SM.offerBundle('0.11.4', '1', '0.11.4', '2'), true, 'the repaired bundle reaches a laptop with the broken one');
    assert.equal(SM.offerBundle('0.11.4', '2', '0.11.4', '2'), false, 'one that has it is left alone');
    assert.equal(SM.offerBundle('0.11.4', '1', '0.11.4', null), false, 'a release from before the number');
    assert.equal(SM.offerBundle('0.11.4', '2', '0.12.0', '1'), true, 'another Open WebUI, as before');
    assert.equal(SM.offerBundle('unknown', '1', '0.11.4', '2'), false, 'nothing installed yet: the first run downloads it');
    assert.equal(SM.offerBundle('0.11.4', '1', null, null), false, 'GitHub could not be read');
    // Never an older Open WebUI: its migrations go one way (the owner, 2026-12-10).
    assert.equal(SM.offerBundle('0.13.3', '2', '0.14.0', '2'), true, 'a newer one');
    assert.equal(SM.offerBundle('0.14.0', '2', '0.13.3', '2'), false, '0.13.3 cannot open a folder 0.14.0 migrated');
    assert.equal(SM.offerBundle('0.14.0', '1', '0.13.3', '9'), false, 'a higher rev does not make an older one newer');
    assert.equal(SM.offerBundle('0.9.9', '1', '0.10.0', '1'), true, 'numbers, not text: 10 > 9');
    assert.equal(SM.offerBundle('0.14.0', '3', '0.14.0', '2'), false, 'the same one with a lower rev');
    assert.equal(SM.offerBundle('0.14.0', '2', '0.14.0rc1', '3'), false, 'a version that does not parse');
    assert.equal(SM.offerBundle('0.14.0', '2', '0.14.0', 'x'), false, 'a rev that does not parse');
    assert.equal(SM.offerBundle('0.14', '1', '0.14.0', '2'), true, 'a missing part counts as 0: the same version, a higher rev');
    assert.ok(fs.readFileSync(path.join(SRC, 'sidecarManager.ts'), 'utf8').includes(
      'if (!offerBundle(bundledOwuiVersion(), bundledRev(), found.owuiVersion, found.bundleRev)) {'), 'checked again where the download starts');
    // A repaired bundle downloads by itself, once; another Open WebUI waits for a person (owner 2026-11-09).
    assert.equal(SM.repairWanted({ current: '0.11.4', latest: '0.11.4', updateAvailable: true }, false), true);
    assert.equal(SM.repairWanted({ current: '0.11.4', latest: '0.11.4', updateAvailable: true }, true), false, 'already staged');
    assert.equal(SM.repairWanted({ current: '0.11.4', latest: '0.12.0', updateAvailable: true }, false), false, 'a new Open WebUI is a click');
    assert.equal(SM.repairWanted({ current: '0.11.4', latest: null, updateAvailable: false }, false), false);
    const src = indexSrc();
    assert.ok(src.includes('void checkOwuiUpdate().then((r) => (repairWanted(r, updateStaged())'), 'checked a minute after a packaged start');
  });

  test('a release file is found by its download link, never the GitHub API (2026-11-10: 60 requests an hour for a whole school)', async () => {
    const DL = 'https://github.com/b2renger/LlmOnLan/releases/download/';
    const STORE = 'https://release-assets.githubusercontent.com/x?sig=1';
    // As github.com answers HEAD: latest → the tag's link; the tag's link → the file's storage, or 404.
    const github = (/** @type {Record<string, {status: number, location?: string}>} */ map) => {
      /** @type {string[]} */ const seen = [];
      return { seen, head: async (/** @type {string} */ u) => { seen.push(u); return map[u] || { status: 404 }; } };
    };
    const files = {
      'https://github.com/b2renger/LlmOnLan/releases/latest/download/owui-sidecar-win32-x64.tar.gz': { status: 302, location: `${DL}v0.2.16/owui-sidecar-win32-x64.tar.gz` },
      [`${DL}v0.2.16/owui-sidecar-win32-x64.tar.gz`]: { status: 302, location: STORE },
      'https://github.com/b2renger/LlmOnLan/releases/latest/download/nope.tar.gz': { status: 302, location: `${DL}v0.2.16/nope.tar.gz` },
    };
    let g = github(files);
    assert.equal(await SM.releaseAssetUrl('latest', 'owui-sidecar-win32-x64.tar.gz', g.head), `${DL}v0.2.16/owui-sidecar-win32-x64.tar.gz`, 'the tag\'s own link, not latest\'s');
    assert.ok(g.seen.every((u) => !u.includes('api.github.com')));
    assert.equal(await SM.releaseAssetUrl('v0.2.16', 'owui-sidecar-win32-x64.tar.gz', github(files).head), `${DL}v0.2.16/owui-sidecar-win32-x64.tar.gz`);
    assert.equal(await SM.releaseAssetUrl('latest', 'nope.tar.gz', github(files).head), null, 'the latest release has no such file');
    assert.equal(await SM.releaseAssetUrl('v9.9.9', 'owui-sidecar-win32-x64.tar.gz', github(files).head), null, 'no such release');
    await assert.rejects(SM.releaseAssetUrl('v0.2.16', 'x', async () => ({ status: 429 })), /GitHub 429/, 'a refusal is an error the callers turn into null');
    // The coding agent, on a release whose files are still being uploaded (v0.2.35 had no Mac agent for 15 minutes, 2026-12-31):
    // the version before it has one. None anywhere is null; GitHub out of reach is an error, never "there is none".
    const mac = 'dsh-runtime-darwin-arm64.tar.gz';
    assert.equal(await SM.newestWith('0.2.17', mac, github({ [`${DL}v0.2.16/${mac}`]: { status: 302, location: STORE } }).head), `${DL}v0.2.16/${mac}`, 'the version before');
    const old = github({ [`${DL}v0.2.33/${mac}`]: { status: 302, location: STORE } }).head;
    assert.equal(await SM.newestWith('0.2.35', mac, old), `${DL}v0.2.33/${mac}`, 'two versions back');
    assert.equal(await SM.newestWith('0.2.35', mac, async () => ({ status: 404 })), null);
    await assert.rejects(SM.newestWith('0.2.35', mac, async () => { throw new Error('getaddrinfo ENOTFOUND github.com'); }), /ENOTFOUND/);
    const src = fs.readFileSync(path.join(SRC, 'sidecarManager.ts'), 'utf8');
    assert.ok(!src.includes('api.github.com'), 'the chat engine and the coding agent never ask the API');
  });

  test('L8 (review 2026-12-21): an archive is compared with its release\'s <archive>.sha256, written by release.yml, before anything is unpacked or removed; a release without one installs as before', async () => {
    const cp = require('node:child_process');
    // The line CI runs, read from release.yml and run here on a real archive: the writer and the reader meet.
    const yml = fs.readFileSync(path.join(SHELL, '..', '.github', 'workflows', 'release.yml'), 'utf8');
    const ci = /node -e "([^"]+)" "\$f" > "\$f\.sha256"/.exec(yml);
    assert.ok(ci, 'release.yml writes a sum beside each archive');
    assert.ok(yml.includes('for f in owui-sidecar-*.tar.gz dsh-runtime-*.tar.gz; do'), 'both archives');
    assert.ok(yml.includes(' owui-sidecar-*.tar.gz.sha256 ') && yml.includes(' dsh-runtime-*.tar.gz.sha256)'), 'and uploads the sums');
    const work = tempDir('l8');
    const bundle = path.join(work, 'bundle');
    fs.mkdirSync(bundle);
    fs.writeFileSync(path.join(bundle, 'NEW'), 'the new bundle\n');
    // Relative paths from cwd: GNU tar reads an absolute C:\… as host:path (installFrom's own note).
    cp.execFileSync('tar', ['-czf', 'owui-sidecar-win32-x64.tar.gz', '-C', 'bundle', '.'], { cwd: work });
    const archive = path.join(work, 'owui-sidecar-win32-x64.tar.gz');
    const written = cp.execFileSync(process.execPath, ['-e', ci[1], archive], { env: { ...process.env, ELECTRON_RUN_AS_NODE: '1' }, encoding: 'utf8' });
    assert.match(written, /^[0-9a-f]{64}\n$/, 'what CI writes: the hex digits and a newline');

    const URL = 'https://example.invalid/releases/download/v0.2.32/owui-sidecar-win32-x64.tar.gz';
    const dest = path.join(work, 'sidecar');
    const old = () => { fs.rmSync(dest, { recursive: true, force: true }); fs.mkdirSync(dest); fs.writeFileSync(path.join(dest, 'OLD'), 'the bundle in use\n'); };
    let downloads = 0;
    /** @type {string[]} */ const asked = [];
    const install = (/** @type {{status: number, body?: string}} */ answer) => SM.installFrom(URL, dest, undefined, {
      precompile: false,
      get: async (/** @type {string} */ u) => { asked.push(u); return { body: '', ...answer }; },
      download: async (/** @type {string} */ _u, /** @type {string} */ to) => { downloads++; fs.copyFileSync(archive, to); },
    });
    const mine = () => fs.readdirSync(os.tmpdir()).filter((f) => f.startsWith(`lol-sidecar-${process.pid}-`));
    const before = mine().length;

    old();
    await assert.rejects(install({ status: 200, body: `${'0'.repeat(64)}\n` }), /did not arrive whole: its checksum differs from the release's\. Nothing was changed\./);
    assert.deepEqual(fs.readdirSync(dest), ['OLD'], 'a sum that differs: the bundle in use is kept as it was');
    assert.ok(!fs.existsSync(`${dest}.stage`), 'nothing was unpacked');
    assert.equal(mine().length, before, 'and the download is removed');
    assert.deepEqual(asked, [`${URL}.sha256`], 'the sum of the same release, beside the archive');

    downloads = 0;
    await assert.rejects(install({ status: 200, body: '<html>not a sum</html>' }), /owui-sidecar-win32-x64\.tar\.gz\.sha256 on the release is not a checksum\./);
    await assert.rejects(install({ status: 500 }), /GitHub 500 for owui-sidecar-win32-x64\.tar\.gz\.sha256/, 'a failed read is an error, never an unchecked install');
    assert.equal(downloads, 0, 'read before the download: a refusal costs no 0.8 GB');
    assert.deepEqual(fs.readdirSync(dest), ['OLD']);

    await install({ status: 200, body: written.toUpperCase() });
    assert.deepEqual(fs.readdirSync(dest), ['NEW'], 'the sum CI wrote (in either case) matches: installed');

    old();
    await install({ status: 404 });
    assert.deepEqual(fs.readdirSync(dest), ['NEW'], 'a release from before the sums installs as before');
    assert.equal(mine().length, before);
  });

  test('a download cut short, or an archive that does not unpack, leaves nothing in the temp folder (each Retry used to leave its part, up to 0.8 GB)', async () => {
    const work = tempDir('cut');
    const dest = path.join(work, 'sidecar');
    fs.mkdirSync(dest);
    fs.writeFileSync(path.join(dest, 'OLD'), 'the bundle in use\n');
    const mine = () => fs.readdirSync(os.tmpdir()).filter((f) => f.startsWith(`lol-sidecar-${process.pid}-`));
    const before = mine().length;
    const URL = 'https://example.invalid/releases/download/v0.2.32/owui-sidecar-win32-x64.tar.gz';
    const none = async () => ({ status: 404, body: '' });
    // The Wi-Fi drops halfway: what had arrived is on disk when the download fails.
    await assert.rejects(SM.installFrom(URL, dest, undefined, { precompile: false, get: none,
      download: async (/** @type {string} */ _u, /** @type {string} */ to) => { fs.writeFileSync(to, Buffer.alloc(1 << 20)); throw new Error('socket hang up'); } }), /socket hang up/);
    assert.equal(mine().length, before, 'the part that arrived is removed');
    // A release from before the sums whose archive is damaged: tar refuses it.
    await assert.rejects(SM.installFrom(URL, dest, undefined, { precompile: false, get: none,
      download: async (/** @type {string} */ _u, /** @type {string} */ to) => { fs.writeFileSync(to, 'not a gzip archive'); } }));
    assert.equal(mine().length, before, 'the archive tar refused is removed');
    assert.ok(!fs.existsSync(`${dest}.stage`), 'and so is what it began to unpack');
    assert.deepEqual(fs.readdirSync(dest), ['OLD'], 'the bundle in use is kept');
  });

  test('B-3 checkOwuiUpdate/downloadOwuiUpdate: a dev build answers at once and stages nothing', async () => {
    resetTrees();
    fakeApp.isPackaged = false;
    const r = await SM.checkOwuiUpdate();
    assert.equal(r.latest, null);
    assert.equal(r.updateAvailable, false);
    assert.match(r.error, /installed build/);
    const d = await SM.downloadOwuiUpdate();
    assert.equal(d.ok, false);
    assert.equal(fs.existsSync(pending), false, 'no ~700 MB sidecar.pending in a dev tree');
  });

  // ---------------------------------------------------------------- the client's data in DATA_DIR
  // Owner rule 2026-09-27: LOL Chat's history and the Computer's graphs live in the data folder, as
  // the main window's session at <DATA_DIR>/lol-client (clientData.ts, run by index.ts before app
  // 'ready'). Fixtures are the Chromium layout measured on Electron 42.
  const write = (/** @type {string} */ f, /** @type {string} */ text) => { fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, text); };
  /** Every file under dir → its text, keyed by the path relative to dir (forward slashes). */
  const snapshot = (/** @type {string} */ dir) => {
    /** @type {Record<string, string>} */ const out = {};
    const walk = (/** @type {string} */ d) => {
      let ents = [];
      try { ents = fs.readdirSync(d, { withFileTypes: true }); } catch { return; }
      for (const e of ents) {
        const p = path.join(d, e.name);
        if (e.isDirectory()) walk(p); else out[path.relative(dir, p).split(path.sep).join('/')] = fs.readFileSync(p, 'utf8');
      }
    };
    walk(dir);
    return out;
  };
  /** A v0.1.45 userData: the default session's storage, plus things that are NOT the client's. */
  const legacyProfile = (/** @type {string} */ ud) => {
    write(path.join(ud, 'IndexedDB', 'file__0.indexeddb.leveldb', 'CURRENT'), 'MANIFEST-000001\n');
    write(path.join(ud, 'IndexedDB', 'file__0.indexeddb.leveldb', '000003.log'), 'threads: Rig notes');
    write(path.join(ud, 'IndexedDB', 'file__0.indexeddb.leveldb', 'LOCK'), '');
    write(path.join(ud, 'IndexedDB', 'file__0.indexeddb.blob', '1', '00', '1'), '%PDF a graph attachment');
    write(path.join(ud, 'Local Storage', 'leveldb', '000003.log'), 'lol:view=computer lol.chat.threads.v1=[...]');
    write(path.join(ud, 'Local Storage', 'leveldb', 'LOCK'), '');
    write(path.join(ud, 'WebStorage', 'QuotaManager'), 'sqlite');
    write(path.join(ud, 'Partitions', 'owui', 'Local Storage', 'leveldb', '000003.log'), 'owui token');
    write(path.join(ud, 'Cache', 'Cache_Data', 'index'), 'cache');
    write(path.join(ud, 'shell-settings.json'), '{}');
  };
  /** A client session folder as Chromium leaves it. */
  const sessionFolder = (/** @type {string} */ dir, /** @type {string} */ tag) => {
    write(path.join(dir, 'IndexedDB', 'file__0.indexeddb.leveldb', '000003.log'), `threads: ${tag}`);
    write(path.join(dir, 'IndexedDB', 'file__0.indexeddb.leveldb', 'LOCK'), '');
    write(path.join(dir, 'Local Storage', 'leveldb', '000003.log'), `prefs: ${tag}`);
    write(path.join(dir, 'WebStorage', 'QuotaManager'), `quota: ${tag}`);
  };
  const CLIENT_FILES = [
    'IndexedDB/file__0.indexeddb.blob/1/00/1', 'IndexedDB/file__0.indexeddb.leveldb/000003.log',
    'IndexedDB/file__0.indexeddb.leveldb/CURRENT', 'Local Storage/leveldb/000003.log', 'WebStorage/QuotaManager',
  ];

  test('clientDataDir: the client session lives in <DATA_DIR>/lol-client', () => {
    const data = path.join(tempDir('cdd'), 'My LlmOnLan data');
    assert.equal(CD.CLIENT_DIR_NAME, 'lol-client');
    assert.equal(CD.clientDataDir(data), path.join(data, 'lol-client'));
    assert.deepEqual([...CD.LEGACY_ITEMS], ['IndexedDB', 'Local Storage', 'WebStorage']);
    assert.equal(CD.hasClientData(path.join(data, 'lol-client')), false);
    write(path.join(data, 'lol-client', 'Local Storage', 'leveldb', 'CURRENT'), 'x');
    assert.equal(CD.hasClientData(path.join(data, 'lol-client')), true, 'a folder a session opened once has Local Storage');
  });

  test('migrateLegacy: copies the three folders into an empty target, skips LOCK, leaves the rest behind', () => {
    const ud = tempDir('legacy-ud');
    legacyProfile(ud);
    const before = snapshot(ud);
    const target = CD.clientDataDir(path.join(ud, 'owui-data'));
    const r = CD.migrateLegacy(ud, target);
    assert.equal(r.ok, true, r.error);
    assert.deepEqual(r.copied, ['IndexedDB', 'Local Storage', 'WebStorage']);
    assert.deepEqual(Object.keys(snapshot(target)).sort(), CLIENT_FILES,
      'exactly the client storage, blobs included — no LOCK, no Cache, no Partitions/owui, no settings');
    assert.equal(snapshot(target)['IndexedDB/file__0.indexeddb.blob/1/00/1'], '%PDF a graph attachment');
    const after = snapshot(ud);
    for (const [k, v] of Object.entries(before)) assert.equal(after[k], v, `the source lost or changed ${k} — it is the backup`);
  });

  test('migrateLegacy: never overwrites a target that already has a history, never deletes the source', () => {
    const ud = tempDir('legacy-ud2');
    legacyProfile(ud);
    const target = path.join(tempDir('legacy-t2'), 'lol-client');
    write(path.join(target, 'Local Storage', 'leveldb', '000003.log'), 'the NEWER history');
    const r = CD.migrateLegacy(ud, target);
    assert.deepEqual(r, { ok: true, copied: [], skipped: 'target-has-data' });
    assert.deepEqual(snapshot(target), { 'Local Storage/leveldb/000003.log': 'the NEWER history' });
    assert.equal(fs.existsSync(path.join(ud, 'IndexedDB', 'file__0.indexeddb.leveldb', '000003.log')), true);

    const emptyUd = tempDir('legacy-none');
    write(path.join(emptyUd, 'shell-settings.json'), '{}');
    const fresh = path.join(tempDir('legacy-t3'), 'lol-client');
    assert.deepEqual(CD.migrateLegacy(emptyUd, fresh), { ok: true, copied: [], skipped: 'no-legacy-data' });
    assert.equal(fs.existsSync(fresh), false, 'a fresh install creates nothing');
  });

  test('migrateLegacy: a copy that fails half-way is removed again (the next launch retries), source intact', () => {
    const ud = tempDir('legacy-fail');
    legacyProfile(ud);
    const before = snapshot(ud);
    const target = path.join(tempDir('legacy-fail-t'), 'lol-client');
    write(path.join(target, 'WebStorage'), 'a FILE where the folder goes');     // copying the folder onto it fails
    const r = CD.migrateLegacy(ud, target);
    assert.equal(r.ok, false);
    assert.ok(r.error);
    assert.equal(CD.hasClientData(target), false, 'the half copy of IndexedDB / Local Storage is gone');
    assert.equal(fs.readFileSync(path.join(target, 'WebStorage'), 'utf8'), 'a FILE where the folder goes', 'what was there is kept');
    assert.deepEqual(snapshot(ud), before);
  });

  test('movePendingClientData: copies, then removes the source; no staging folder left', () => {
    const root = tempDir('move');
    const from = path.join(root, 'old', 'lol-client');
    const to = path.join(root, 'new data', 'lol-client');
    sessionFolder(from, 'mine');
    const r = CD.movePendingClientData(from, to);
    assert.deepEqual(r, { ok: true, moved: true, replacedTo: undefined });
    assert.deepEqual(snapshot(to), {
      'IndexedDB/file__0.indexeddb.leveldb/000003.log': 'threads: mine',
      'Local Storage/leveldb/000003.log': 'prefs: mine',
      'WebStorage/QuotaManager': 'quota: mine',
    });
    assert.equal(fs.existsSync(from), false, 'the source is removed once the copy is in place');
    assert.equal(fs.existsSync(`${to}.moving`), false);
    assert.deepEqual(CD.movePendingClientData(from, to), { ok: true, moved: false }, 'nothing left to move: a no-op');
  });

  test('movePendingClientData: refuses nested paths and leaves the source intact on failure', () => {
    const root = tempDir('move-bad');
    const from = path.join(root, 'data', 'lol-client');
    sessionFolder(from, 'keep me');
    const before = snapshot(from);
    const inside = CD.movePendingClientData(from, path.join(from, 'sub', 'lol-client'));
    assert.equal(inside.ok, false);
    assert.match(inside.error, /inside/);
    const outside = CD.movePendingClientData(from, path.dirname(from));
    assert.equal(outside.ok, false);
    assert.match(outside.error, /inside/);

    write(path.join(root, 'not-a-folder'), 'a file');                  // mkdir of the target's parent fails
    const failed = CD.movePendingClientData(from, path.join(root, 'not-a-folder', 'lol-client'));
    assert.equal(failed.ok, false);
    assert.ok(failed.error);
    assert.deepEqual(snapshot(from), before, 'the source is untouched after every refusal and failure');
  });

  test('movePendingClientData: a history already at the target is set aside, never deleted', () => {
    const root = tempDir('move-replace');
    const from = path.join(root, 'old', 'lol-client');
    const to = path.join(root, 'new', 'lol-client');
    sessionFolder(from, 'moving');
    sessionFolder(to, 'was here');
    const r = CD.movePendingClientData(from, to, new Date('2026-09-27T10:00:00Z'));
    assert.equal(r.ok, true);
    assert.equal(r.replacedTo, `${path.resolve(to)}.replaced-2026-09-27T10-00-00-000Z`);
    assert.equal(snapshot(to)['Local Storage/leveldb/000003.log'], 'prefs: moving');
    assert.equal(snapshot(r.replacedTo)['Local Storage/leveldb/000003.log'], 'prefs: was here');
  });

  test('moveDataDir {exclude}: OWUI data moves, lol-client stays for the next boot', () => {
    const root = tempDir('owui-move');
    const src = path.join(root, 'old');
    const dest = path.join(root, 'new');
    write(path.join(src, 'webui.db'), 'db');
    write(path.join(src, 'uploads', 'a.pdf'), 'pdf');
    write(path.join(src, 'LOL Studio Projects', 'p1', 'out.txt'), 'file box');
    sessionFolder(path.join(src, 'lol-client'), 'held open');
    const r = DM.moveDataDir(src, dest, { exclude: ['lol-client'] });
    assert.deepEqual(r, { ok: true });
    assert.deepEqual(Object.keys(snapshot(dest)).sort(), ['LOL Studio Projects/p1/out.txt', 'uploads/a.pdf', 'webui.db']);
    assert.deepEqual(fs.readdirSync(src), ['lol-client'], 'only the client session is left, for the boot move');
    assert.equal(DM.moveDataDir(path.join(root, 'x'), path.join(root, 'x', 'y'), { exclude: ['lol-client'] }).ok, true,
      'a missing source is still "nothing to copy"');
  });

  // Night n° 50's review: Electron's own fs.rmSync goes through a Windows folder link and deletes what it points to. The
  // move answered ok, and a person's other folder was empty. Only Electron's Node shows it: run this file with on-electron.
  test('moveDataDir: a project that links to a folder elsewhere: that folder keeps its files, the link still works', () => {
    const root = tempDir('owui-move-link');
    const src = path.join(root, 'old'); const dest = path.join(root, 'new'); const other = path.join(root, 'my-other-work');
    const project = path.join(src, 'LOL Studio Projects', 'site');
    write(path.join(other, 'thesis.txt'), 'a year of work');
    write(path.join(project, 'index.html'), '<h1>');
    write(path.join(project, 'packages', 'ui', 'ui.js'), 'ui');
    { const el = /** @type {any} */ (process); el.noAsar = true; try { write(path.join(project, 'dist', 'app.asar'), 'one file, a folder to Electron\'s fs'); } finally { el.noAsar = false; } }
    write(path.join(project, '.git', 'objects', '02', '145a'), 'blob');
    fs.chmodSync(path.join(project, '.git', 'objects', '02', '145a'), 0o444);            // as git leaves each object
    fs.symlinkSync(other, path.join(project, 'assets'), 'junction');                      // out of the data folder
    fs.symlinkSync(path.join(project, 'packages', 'ui'), path.join(project, 'ui'), 'junction');   // inside it (a workspace)
    fs.symlinkSync(path.join(root, 'nowhere'), path.join(project, 'gone'), 'junction');   // and one that points at nothing
    assert.deepEqual(DM.moveDataDir(src, dest), { ok: true });
    assert.equal(fs.readFileSync(path.join(other, 'thesis.txt'), 'utf8'), 'a year of work', 'what the link points to is not ours to delete');
    assert.equal(fs.existsSync(src), false, 'the old folder is gone, its read-only file and its dead link too');
    const moved = path.join(dest, 'LOL Studio Projects', 'site');
    assert.equal(fs.lstatSync(path.join(moved, 'assets')).isSymbolicLink(), true, 'the link is carried over as a link');
    assert.equal(fs.readFileSync(path.join(moved, 'assets', 'thesis.txt'), 'utf8'), 'a year of work');
    { const el = /** @type {any} */ (process); el.noAsar = true; try { assert.equal(fs.lstatSync(path.join(moved, 'dist', 'app.asar')).isFile(), true); } finally { el.noAsar = false; } }
    assert.equal(fs.readFileSync(path.join(moved, 'ui', 'ui.js'), 'utf8'), 'ui', 'a link inside the data folder follows it');
    assert.equal(fs.lstatSync(path.join(moved, 'gone')).isSymbolicLink(), true);
  });

  test('moveDataDir: a data folder that is itself a link: its files move, once', () => {
    const root = tempDir('owui-move-root');
    const real = path.join(root, 'big-disk'); const src = path.join(root, 'data'); const dest = path.join(root, 'new');
    write(path.join(real, 'webui.db'), 'db'); write(path.join(real, 'lol-client', 'x'), 'held open');
    fs.symlinkSync(real, src, 'junction');
    assert.deepEqual(DM.moveDataDir(src, dest, { exclude: ['lol-client'] }), { ok: true });
    assert.equal(fs.readFileSync(path.join(dest, 'webui.db'), 'utf8'), 'db');
    assert.deepEqual(fs.readdirSync(real), ['lol-client']);
  });

  // A folder that can hold a person's or an app's files is removed by removeTree. These four hold only what we put there
  // ourselves (the chat engine, the helper's own environment, the embedding model's cache, a marker file).
  test('no recursive rmSync in the main process but on folders of our own', () => {
    const dir = new URL('../../../src/main/', import.meta.url);
    const own = new Set(['sidecarManager.ts', 'mcpoSupervisor.ts', 'configBridge.ts', 'sidecar.ts', 'removeTree.ts']);
    const found = fs.readdirSync(dir).filter((f) => f.endsWith('.ts') && !own.has(f) && /rmSync\([^;]*recursive/.test(fs.readFileSync(new URL(f, dir), 'utf8')));
    assert.deepEqual(found, []);
  });

  test('prepareClientData + store: a Preferences move lands at the next boot and the marker is cleared', () => {
    const ud = tempDir('boot-ud');
    const oldData = path.join(tempDir('boot-old'), 'data');
    const newData = path.join(tempDir('boot-new'), 'data');
    sessionFolder(CD.clientDataDir(oldData), 'moved by prefs');
    // What set-data-dir saves before the relaunch — through the real store, onto disk.
    STORE.updateSettings({
      dataDir: newData, legacyClientDataImported: true,
      pendingClientMove: { from: CD.clientDataDir(oldData), to: CD.clientDataDir(newData) },
    });
    const onDisk = () => JSON.parse(fs.readFileSync(path.join(USER_DATA, 'shell-settings.json'), 'utf8'));
    assert.deepEqual(onDisk().pendingClientMove, { from: CD.clientDataDir(oldData), to: CD.clientDataDir(newData) },
      'the marker is in shell-settings.json, so it survives the relaunch');

    const s = STORE.loadSettings();
    const plan = CD.prepareClientData({
      userDataDir: ud, dataDir: s.dataDir, settings: s, save: (/** @type {any} */ p) => { STORE.updateSettings(p); },
    });
    assert.equal(plan.dir, CD.clientDataDir(newData));
    assert.equal(snapshot(CD.clientDataDir(newData))['Local Storage/leveldb/000003.log'], 'prefs: moved by prefs');
    assert.equal(fs.existsSync(oldData), false, 'the old data folder, empty once lol-client left it, is removed');
    assert.equal(STORE.loadSettings().pendingClientMove, null);
    assert.equal(onDisk().pendingClientMove, null, 'the marker is cleared ON DISK: the next launch does not move again');
    assert.equal(plan.notices.length, 1);
    assert.equal(plan.notices[0].level, 'info');
    assert.match(plan.notices[0].text, /now lives in/);
  });

  test('prepareClientData: a move that fails keeps the marker and runs on the untouched source', () => {
    const ud = tempDir('boot-fail-ud');
    const root = tempDir('boot-fail');
    const from = CD.clientDataDir(path.join(root, 'old'));
    sessionFolder(from, 'still here');
    write(path.join(root, 'blocked'), 'a file where the new data folder goes');
    const to = CD.clientDataDir(path.join(root, 'blocked'));
    /** @type {Record<string, any>} */ let saved = {};
    const plan = CD.prepareClientData({
      userDataDir: ud, dataDir: path.join(root, 'blocked'),
      settings: { pendingClientMove: { from, to }, legacyClientDataImported: true },
      save: (/** @type {any} */ p) => { saved = { ...saved, ...p }; }, attempts: 2, sleep: () => {},
    });
    assert.equal(plan.dir, from, 'the window opens on the data it had');
    assert.deepEqual(saved, {}, 'the marker stays: the next launch tries again');
    assert.equal(snapshot(from)['Local Storage/leveldb/000003.log'], 'prefs: still here');
    assert.equal(plan.notices[0].level, 'warn');
    assert.equal(plan.log.filter((/** @type {string} */ l) => /attempt \d failed/.test(l)).length, 2, 'retried');
  });

  test('prepareClientData: the v0.1.x import runs once — a later "Start fresh" folder stays empty', () => {
    const ud = tempDir('boot-legacy-ud');
    legacyProfile(ud);
    const first = path.join(tempDir('boot-legacy-a'), 'data');
    /** @type {any} */ let settings = { pendingClientMove: null, legacyClientDataImported: false };
    const save = (/** @type {any} */ p) => { settings = { ...settings, ...p }; };
    const plan = CD.prepareClientData({ userDataDir: ud, dataDir: first, settings, save });
    assert.equal(plan.dir, CD.clientDataDir(first));
    assert.deepEqual(Object.keys(snapshot(plan.dir)).sort(), CLIENT_FILES);
    assert.equal(settings.legacyClientDataImported, true);
    assert.equal(plan.notices[0].level, 'info');

    const fresh = path.join(tempDir('boot-legacy-b'), 'data');
    const again = CD.prepareClientData({ userDataDir: ud, dataDir: fresh, settings, save });
    assert.equal(again.dir, CD.clientDataDir(fresh));
    assert.equal(CD.hasClientData(again.dir), false, 'the old v0.1.x copy is not poured into a fresh folder');
    assert.deepEqual(again.notices, []);
  });

  test('prepareClientData: an older build writing the old IndexedDB after the import is warned about, once per change', () => {
    const ud = tempDir('boot-stamp-ud');
    legacyProfile(ud);
    const data = path.join(tempDir('boot-stamp'), 'data');
    /** @type {any} */ let settings = { pendingClientMove: null, legacyClientDataImported: false, legacyClientDataStamp: null };
    const save = (/** @type {any} */ p) => { settings = { ...settings, ...p }; };
    const boot = () => CD.prepareClientData({ userDataDir: ud, dataDir: data, settings, save });
    boot();
    assert.equal(settings.legacyClientDataStamp, CD.legacyStamp(ud), 'the old copy is fingerprinted at the import');
    assert.ok(settings.legacyClientDataStamp);
    assert.deepEqual(boot().notices, [], 'unchanged: nothing to say');

    // A dev build from before this change (default session, sharing this userData) saved a chat there.
    write(path.join(ud, 'IndexedDB', 'file__0.indexeddb.leveldb', '000005.log'), 'a chat written after the import');
    const warned = boot();
    assert.equal(warned.notices.length, 1);
    assert.equal(warned.notices[0].level, 'warn');
    assert.match(warned.notices[0].text, /not merged/);
    assert.ok(warned.notices[0].text.includes(path.join(ud, 'IndexedDB')), 'it says where that history is');
    assert.equal(snapshot(CD.clientDataDir(data))['IndexedDB/file__0.indexeddb.leveldb/000005.log'], undefined, 'and merges nothing');
    assert.deepEqual(boot().notices, [], 'once per change, not at every launch');

    // A data folder that already had a history when the import first ran: said, not merged.
    const ud2 = tempDir('boot-stamp-ud2');
    legacyProfile(ud2);
    const data2 = path.join(tempDir('boot-stamp2'), 'data');
    sessionFolder(CD.clientDataDir(data2), 'dev build');
    /** @type {any} */ let s2 = { pendingClientMove: null, legacyClientDataImported: false };
    const first = CD.prepareClientData({ userDataDir: ud2, dataDir: data2, settings: s2, save: (/** @type {any} */ p) => { s2 = { ...s2, ...p }; } });
    assert.equal(first.notices[0].level, 'warn');
    assert.match(first.notices[0].text, /already had a LOL Vibe history/);
    assert.equal(snapshot(CD.clientDataDir(data2))['Local Storage/leveldb/000003.log'], 'prefs: dev build', 'nothing overwritten');
  });

  test('prepareClientData: an unwritable DATA_DIR falls back to <userData>/lol-client, says so, and comes back later', () => {
    const ud = tempDir('boot-fb-ud');
    const root = tempDir('boot-fb');
    write(path.join(root, 'drive'), 'a file: the "drive" is not there');
    const away = path.join(root, 'drive', 'data');
    /** @type {any} */ let settings = { pendingClientMove: null, legacyClientDataImported: true };
    const save = (/** @type {any} */ p) => { settings = { ...settings, ...p }; };
    const plan = CD.prepareClientData({ userDataDir: ud, dataDir: away, settings, save });
    assert.equal(plan.dir, path.join(ud, 'lol-client'));
    assert.equal(plan.notices[0].level, 'warn');
    assert.match(plan.notices[0].text, /cannot be written/);

    // That session kept a history in the fallback; the data folder comes back empty → it moves in.
    sessionFolder(path.join(ud, 'lol-client'), 'written while away');
    const back = path.join(root, 'back', 'data');
    const plan2 = CD.prepareClientData({ userDataDir: ud, dataDir: back, settings, save });
    assert.equal(plan2.dir, CD.clientDataDir(back));
    assert.equal(snapshot(plan2.dir)['Local Storage/leveldb/000003.log'], 'prefs: written while away');
    assert.equal(fs.existsSync(path.join(ud, 'lol-client')), false);
  });

  // ---------------------------------------------------------------- io.ts: the Fetch box's GET (ecosystem plan v2 §4.2)
  test('io.checkUrl / blockedAddress: http(s) only, no credentials, never this machine, link-local or a farm port', () => {
    const IO = require(path.join(BUILD, 'io.js'));
    const code = (u, allow) => { const r = IO.checkUrl(u, allow); return r.ok ? 'ok' : r.code; };
    assert.equal(code('https://hn.algolia.com/api/v1/search?tags=front_page'), 'ok');
    assert.equal(code('http://192.168.1.40/data.json'), 'ok', 'a LAN device (an ESP32) is allowed');
    assert.equal(code('file:///C:/secret.txt'), 'E_SCHEME');
    assert.equal(code('ftp://example.org/x'), 'E_SCHEME');
    assert.equal(code('not a url'), 'E_URL');
    assert.equal(code('https://user:pw@example.org/'), 'E_CREDENTIALS');
    assert.equal(code('http://localhost:9000/'), 'E_LOCAL');
    assert.equal(code('http://127.0.0.5/'), 'E_LOCAL');
    assert.equal(code('http://[::1]:8000/'), 'E_LOCAL');
    assert.equal(code('http://169.254.169.254/latest/meta-data'), 'E_LOCAL', 'link-local (cloud metadata style) is refused');
    assert.equal(code('http://10.10.16.58:4000/v1/models'), 'E_FARM', 'the farm proxy port');
    assert.equal(code('http://10.10.16.58:41997/lol/admin'), 'E_FARM', 'the admin panel port');
    assert.equal(code('http://127.0.0.1:5555/', true), 'ok', 'the harness may reach its own fixtures');
    assert.equal(IO.blockedAddress('::ffff:127.0.0.1'), true, 'an IPv4-mapped loopback');
    // Critic P1P2 M1: `new URL` rewrites a mapped address to HEX, which a dotted-quad regex missed.
    assert.equal(new URL('http://[::ffff:127.0.0.1]:9/').hostname, '[::ffff:7f00:1]', 'what the URL parser really hands us');
    assert.equal(code('http://[::ffff:127.0.0.1]:5555/'), 'E_LOCAL', 'mapped loopback, hex form');
    assert.equal(code('http://[::ffff:169.254.169.254]/'), 'E_LOCAL', 'mapped link-local');
    assert.equal(code('http://[::ffff:0.0.0.0]:80/'), 'E_LOCAL', 'mapped any');
    assert.equal(code('http://[::127.0.0.1]:80/'), 'E_LOCAL', 'IPv4-compatible form');
    assert.equal(code('http://[64:ff9b::7f00:1]/'), 'E_LOCAL', 'NAT64 form');
    assert.equal(code('http://2130706433/'), 'E_LOCAL', 'a decimal IPv4 (the URL parser makes it 127.0.0.1)');
    assert.equal(code('http://[::ffff:8.8.8.8]/'), 'ok', 'a mapped PUBLIC address stays reachable');
    assert.equal(code('http://example.org:8892/'), 'E_FARM', 'the speech-to-text port is a farm port too');
    assert.equal(code('http://10.10.16.58:8894/v1/embeddings'), 'E_FARM', 'document search');
    assert.equal(code('http://example.org:8100/v1/models'), 'E_FARM', "the farm's vLLM");
    assert.equal(code('http://10.10.16.58:8895/health'), 'E_FARM', 'the SVG tracer (review 2026-12-03)');
    assert.equal(code('http://example.org:1883/'), 'ok', "MQTT's standard port: a person's own broker");
    const own = Object.values(os.networkInterfaces()).flat().find((a) => a && a.family === 'IPv4' && !a.internal);
    if (own) assert.equal(IO.blockedAddress(own.address), true, `this machine's own LAN address (${own.address})`);
    assert.equal(IO.blockedAddress('fe80::1'), true);
    assert.equal(IO.blockedAddress('8.8.8.8'), false);
    assert.equal(IO.isTextType('application/json; charset=utf-8'), true);
    assert.equal(IO.isTextType('image/png'), false);
  });

  test('io.fetchText: DNS that answers loopback is refused; a redirect is re-checked; the cap holds; errors never throw', async () => {
    const IO = require(path.join(BUILD, 'io.js'));
    const ok = (body, headers = {}) => new Response(body, { status: 200, headers: { 'content-type': 'application/json', ...headers } });
    const pub = async () => [{ address: '93.184.216.34' }];
    // DNS rebinding-lite: a public name that resolves to this machine.
    let r = await IO.fetchText('https://evil.example/', { lookup: async () => [{ address: '127.0.0.1' }], fetchImpl: async () => ok('{}') });
    assert.deepEqual([r.ok, r.code], [false, 'E_LOCAL']);
    // A redirect to a blocked address is refused on the second hop.
    const redirect = new Response(null, { status: 302, headers: { location: 'http://127.0.0.1/x' } });
    r = await IO.fetchText('https://a.example/', { lookup: pub, fetchImpl: async () => redirect });
    assert.deepEqual([r.ok, r.code], [false, 'E_LOCAL']);
    // A good answer, followed through one relative redirect.
    let calls = 0;
    r = await IO.fetchText('https://a.example/start', { lookup: pub, fetchImpl: async (u) => (++calls === 1
      ? new Response(null, { status: 301, headers: { location: '/data' } }) : ok('{"hits":[1,2]}')) });
    assert.equal(r.ok, true);
    assert.equal(r.url, 'https://a.example/data');
    assert.equal(r.text, '{"hits":[1,2]}');
    // Over the cap, streamed (no content-length): cut, E_SIZE.
    const big = 'x'.repeat(IO.FETCH_MAX_BYTES + 10);
    r = await IO.fetchText('https://a.example/big', { lookup: pub, fetchImpl: async () => ok(big, { 'content-type': 'text/plain' }) });
    assert.deepEqual([r.ok, r.code], [false, 'E_SIZE']);
    // Not text, an HTTP error, a thrown fetch: answers, never throws.
    r = await IO.fetchText('https://a.example/p.png', { lookup: pub, fetchImpl: async () => ok('x', { 'content-type': 'image/png' }) });
    assert.equal(r.code, 'E_TYPE');
    r = await IO.fetchText('https://a.example/404', { lookup: pub, fetchImpl: async () => new Response('no', { status: 404 }) });
    assert.deepEqual([r.code, r.status], ['E_HTTP', 404]);
    // What the site said about its refusal rides along, briefly (the rig: an agent retried blind on a bare 400).
    r = await IO.fetchText('https://a.example/q', { lookup: pub, fetchImpl: async () => new Response('{"errors": [{"detail":\n "Page size exceeds allowed maximum: 200"}]}', { status: 400, headers: { 'content-type': 'application/json' } }) });
    assert.deepEqual([r.code, r.status, r.detail], ['E_HTTP', 400, '{"errors": [{"detail": "Page size exceeds allowed maximum: 200"}]}']);
    r = await IO.fetchText('https://a.example/q', { lookup: pub, fetchImpl: async () => new Response('x'.repeat(5000), { status: 500, headers: { 'content-type': 'text/plain' } }) });
    assert.equal(r.detail.length, 301, 'at most 300 characters and an ellipsis');
    r = await IO.fetchText('https://a.example/q', { lookup: pub, fetchImpl: async () => new Response('binary', { status: 500, headers: { 'content-type': 'image/png' } }) });
    assert.equal(r.detail, undefined, 'not text: nothing quoted');
    r = await IO.fetchText('https://a.example/', { lookup: pub, fetchImpl: async () => { throw new Error('ECONNREFUSED'); } });
    assert.equal(r.code, 'E_NET');
    r = await IO.fetchText('https://nowhere.invalid/', { lookup: async () => { throw new Error('ENOTFOUND'); } });
    assert.equal(r.code, 'E_DNS');
    // Critic P1P2 S4: a Location the URL parser refuses is an answer, not a throw.
    r = await IO.fetchText('https://a.example/', { lookup: pub, fetchImpl: async () => new Response(null, { status: 302, headers: { location: 'http://exa mple.com/' } }) });
    assert.equal(r.code, 'E_URL');
  });

  test('io.fetchText with allowed hosts (critic S3): every hop, a redirect included, is checked BEFORE any request', async () => {
    const IO = require(path.join(BUILD, 'io.js'));
    const pub = async () => [{ address: '93.184.216.34' }];
    /** @type {string[]} */ const asked = [];
    const hosts = ['tabular-api.data.gouv.fr'];
    // An open redirect on an allowed host must not carry the request to another one.
    let r = await IO.fetchText('https://tabular-api.data.gouv.fr/go', { lookup: pub, hosts, fetchImpl: async (u) => {
      asked.push(String(u));
      return new Response(null, { status: 302, headers: { location: 'https://evil.example/?data=secret' } });
    } });
    assert.deepEqual([r.ok, r.code, r.message], [false, 'E_HOST', 'evil.example']);
    assert.deepEqual(asked, ['https://tabular-api.data.gouv.fr/go'], 'the other host was never asked');
    r = await IO.fetchText('https://evil.example/', { lookup: pub, hosts, fetchImpl: async () => { throw new Error('must not be called'); } });
    assert.equal(r.code, 'E_HOST', 'a first address outside the list: no request at all');
    r = await IO.fetchText('https://tabular-api.data.gouv.fr/x', { lookup: pub, hosts, fetchImpl: async () => new Response('{}', { status: 200, headers: { 'content-type': 'application/json' } }) });
    assert.equal(r.ok, true, 'an allowed host still reads');
  });

  // ---------------------------------------------------------------- web search v2 (2026-10-05): io.ts + webSearch.ts
  /** A loopback HTTP server for one test; `routes[path](req, res)`. Resolves {port, close, seen}. */
  const serve = async (/** @type {Record<string, (req: any, res: any) => void>} */ routes) => {
    const http = require('http');
    /** @type {{path: string, host: string}[]} */ const seen = [];
    const sockets = new Set();
    const srv = http.createServer((req, res) => {
      const p = String(req.url).split('?')[0];
      seen.push({ path: p, host: String(req.headers.host) });
      (routes[p] || ((_q, s) => { s.writeHead(404); s.end('no'); }))(req, res);
    });
    srv.on('connection', (s) => { sockets.add(s); s.on('close', () => sockets.delete(s)); });
    await new Promise((resolve) => srv.listen(0, '127.0.0.1', resolve));
    return { port: srv.address().port, seen, close: () => { for (const s of sockets) s.destroy(); srv.close(); } };
  };
  const webFixture = (/** @type {string} */ name) => fs.readFileSync(path.join(WEB_FIXTURES, name), 'utf8');

  test('io.privateAddress: web search reads the public internet only — exactly 192.0.0/24 and 192.0.2/24, not all of 192.0/16', () => {
    const IO = require(path.join(BUILD, 'io.js'));
    const table = {
      '192.0.66.31': false, '192.0.2.1': true, '192.0.0.8': true, '192.0.1.1': false, '8.8.8.8': false, '93.184.216.34': false,
      '10.10.16.58': true, '172.16.0.1': true, '172.31.255.255': true, '172.32.0.1': false, '192.168.1.1': true,
      '100.64.0.1': true, '100.127.255.254': true, '100.128.0.1': false, '169.254.169.254': true, '127.0.0.1': true, '0.0.0.0': true,
      '198.18.0.1': true, '224.0.0.251': true, '239.255.43.10': true, '255.255.255.255': true,
      '::1': true, '::': true, 'fd00::1': true, 'fc12::1': true, 'fe80::1': true, 'ff02::1': true, '2001:db8::1': true,
      '2606:4700:4700::1111': false, '::ffff:10.0.0.1': true, '::ffff:8.8.8.8': false, '64:ff9b::a00:1': true, '64:ff9b::808:808': false,
      'fe80::1%eth0': true, 'not-an-ip': true,
    };
    for (const [ip, priv] of Object.entries(table)) assert.equal(IO.privateAddress(ip), priv, ip);
    const code = (u) => { const r = IO.checkUrl(u, false, true); return r.ok ? 'ok' : r.code; };
    assert.equal(code('http://192.168.1.40/'), 'E_LOCAL');
    assert.equal(code('http://[fd00::1]/'), 'E_LOCAL');
    assert.equal(code('http://[::ffff:10.0.0.1]/'), 'E_LOCAL', 'a mapped LAN address, in the hex form the URL parser makes');
    assert.equal(code('http://192.0.66.31/'), 'ok');
    assert.equal(IO.checkUrl('http://192.168.1.40/').ok, true, 'without publicOnly the LAN stays reachable (the Fetch box)');
  });

  test('io.fetchText publicOnly: a name that resolves to the LAN, a LAN literal and a redirect to one are refused before any request', async () => {
    const IO = require(path.join(BUILD, 'io.js'));
    const never = async () => { throw new Error('must not be called'); };
    const ok = (body = '<p>hi</p>') => new Response(body, { status: 200, headers: { 'content-type': 'text/html' } });
    const lan = async () => [{ address: '10.0.0.5' }];
    let r = await IO.fetchText('https://intranet.example/', { publicOnly: true, lookup: lan, fetchImpl: never });
    assert.deepEqual([r.ok, r.code], [false, 'E_LOCAL']);
    r = await IO.fetchText('https://intranet.example/', { lookup: lan, fetchImpl: async () => ok() });
    assert.equal(r.ok, true, 'the Fetch box still reaches a LAN device');
    r = await IO.fetchText('http://192.168.1.40/', { publicOnly: true, fetchImpl: never });
    assert.equal(r.code, 'E_LOCAL');
    /** @type {string[]} */ const asked = [];
    r = await IO.fetchText('https://news.example/a', { publicOnly: true, lookup: async () => [{ address: '93.184.216.34' }],
      fetchImpl: async (u) => { asked.push(String(u)); return new Response(null, { status: 302, headers: { location: 'http://10.1.2.3/admin' } }); } });
    assert.deepEqual([r.code, asked], ['E_LOCAL', ['https://news.example/a']], 'the redirect to the LAN is never followed');
    r = await IO.fetchText('https://cgnat.example/', { publicOnly: true, lookup: async () => [{ address: '93.184.216.34' }, { address: '100.70.0.1' }], fetchImpl: never });
    assert.equal(r.code, 'E_LOCAL', 'one private address among the answers is enough to refuse');
    r = await IO.fetchText('http://192.0.66.31/', { publicOnly: true, fetchImpl: async () => ok() });
    assert.equal(r.ok, true);
  });

  test('io.fetchText: truncate keeps the top of a big page; the charset comes from the header, else the page\'s <meta>, else UTF-8', async () => {
    const IO = require(path.join(BUILD, 'io.js'));
    const pub = async () => [{ address: '93.184.216.34' }];
    const big = 'x'.repeat(5000);
    let r = await IO.fetchText('https://a.example/big', { lookup: pub, truncate: true, maxBytes: 1000,
      fetchImpl: async () => new Response(big, { status: 200, headers: { 'content-type': 'text/html', 'content-length': '5000' } }) });
    assert.deepEqual([r.ok, r.truncated, r.bytes, r.text.length], [true, true, 1000, 1000]);
    r = await IO.fetchText('https://a.example/big', { lookup: pub, maxBytes: 1000, fetchImpl: async () => new Response(big, { status: 200, headers: { 'content-type': 'text/html' } }) });
    assert.equal(r.code, 'E_SIZE', 'without truncate: refused, as before');
    r = await IO.fetchText('https://a.example/small', { lookup: pub, fetchImpl: async () => new Response('{}', { status: 200, headers: { 'content-type': 'application/json' } }) });
    assert.equal(r.truncated, undefined, 'a page that fits says nothing about truncation');
    const latin = Buffer.from([0x63, 0x61, 0x66, 0xe9, 0x20, 0x80]);   // "café €" in windows-1252
    r = await IO.fetchText('https://a.example/fr', { lookup: pub, fetchImpl: async () => new Response(latin, { status: 200, headers: { 'content-type': 'text/plain; charset=windows-1252' } }) });
    assert.equal(r.text, 'café €');
    const meta = Buffer.concat([Buffer.from('<html><head><meta charset="iso-8859-1"></head><body>'), Buffer.from([0x63, 0x61, 0x66, 0xe9])]);
    r = await IO.fetchText('https://a.example/m', { lookup: pub, fetchImpl: async () => new Response(meta, { status: 200, headers: { 'content-type': 'text/html' } }) });
    assert.ok(r.text.endsWith('café'), r.text);
    r = await IO.fetchText('https://a.example/u', { lookup: pub, fetchImpl: async () => new Response('café', { status: 200, headers: { 'content-type': 'text/plain' } }) });
    assert.equal(r.text, 'café', 'no charset: UTF-8, as before');
    r = await IO.fetchText('https://a.example/x', { lookup: pub, fetchImpl: async () => new Response('café', { status: 200, headers: { 'content-type': 'text/plain; charset=no-such-thing' } }) });
    assert.equal(r.text, 'café', 'an unknown charset falls back to UTF-8');
  });

  test('io.fetchText connects to the address it checked (no second DNS answer), decompresses, and its time limit covers DNS', async () => {
    const IO = require(path.join(BUILD, 'io.js'));
    const zlib = require('zlib');
    const page = '<html><body><p>pinned and gzipped: ça marche</p></body></html>';
    const fx = await serve({
      '/gz': (_q, res) => { res.writeHead(200, { 'content-type': 'text/html; charset=utf-8', 'content-encoding': 'gzip' }); res.end(zlib.gzipSync(page)); },
      '/br': (_q, res) => { res.writeHead(200, { 'content-type': 'text/html', 'content-encoding': 'br' }); res.end(zlib.brotliCompressSync(page)); },
      '/go': (_q, res) => { res.writeHead(302, { location: '/gz' }); res.end(); },
    });
    try {
      /** @type {string[]} */ const asked = [];
      // pinned.test does not exist in any DNS: the request can only reach the fixture through the checked answer.
      const lookup = async (/** @type {string} */ h) => { asked.push(h); return [{ address: '127.0.0.1' }]; };
      let r = await IO.fetchText(`http://pinned.test:${fx.port}/go`, { lookup, allowLoopback: true });
      assert.equal(r.ok, true, JSON.stringify(r));
      assert.equal(r.text, page);
      assert.equal(r.url, `http://pinned.test:${fx.port}/gz`);
      assert.deepEqual(asked, ['pinned.test', 'pinned.test'], 'resolved once per hop');
      assert.deepEqual(fx.seen.map((s) => s.host), [`pinned.test:${fx.port}`, `pinned.test:${fx.port}`]);
      r = await IO.fetchText(`http://127.0.0.1:${fx.port}/br`, { allowLoopback: true });
      assert.equal(r.text, page, 'brotli too');
      r = await IO.fetchText(`http://127.0.0.1:${fx.port}/gz`);
      assert.equal(r.code, 'E_LOCAL', 'without the test switch, this machine is refused as before');
      const t0 = Date.now();
      r = await IO.fetchText('https://slow-dns.test/', { lookup: () => new Promise(() => {}), timeoutMs: 150 });
      assert.equal(r.code, 'E_TIMEOUT');
      assert.ok(Date.now() - t0 < 2000, 'a resolver that never answers does not outlive the time limit');
    } finally { fx.close(); }
  });

  test('io.fetchText: a status a fetch Response cannot hold (LinkedIn\'s 999) is an HTTP refusal with its code, not a network error', async () => {
    const IO = require(path.join(BUILD, 'io.js'));
    const fx = await serve({
      '/999': (_q, res) => { res.writeHead(999, { 'content-type': 'text/html' }); res.end('<p>Request denied</p>'); },
      '/403': (_q, res) => { res.writeHead(403, { 'content-type': 'text/plain' }); res.end('Forbidden here'); },
    });
    try {
      let r = await IO.fetchText(`http://127.0.0.1:${fx.port}/999`, { allowLoopback: true });
      assert.deepEqual([r.ok, r.code, r.status, r.message], [false, 'E_HTTP', 999, `http://127.0.0.1:${fx.port}/999`], JSON.stringify(r));
      r = await IO.fetchText(`http://127.0.0.1:${fx.port}/403`, { allowLoopback: true });
      assert.deepEqual([r.code, r.status, r.detail], ['E_HTTP', 403, 'Forbidden here'], 'an ordinary refusal reads as before');
    } finally { fx.close(); }
  });

  test('webSearch.extract: nav, header, cookie banner, share buttons, footer and scripts dropped; a table row kept; the dates read', () => {
    const WS = require(path.join(BUILD, 'webSearch.js'));
    const dl = WS.extract(webFixture('download.html'));
    const text = dl.blocks.map((b) => b.t).join('\n');
    assert.equal(dl.title, 'Download Quill — the free text editor');
    assert.equal(dl.description, 'Download Quill 7.2 LTS for Windows, macOS and Linux.');
    assert.deepEqual([dl.published, dl.newest], ['published 2019-05-02, updated 2026-09-15', '2026-09-15'], 'from the JSON-LD');
    assert.match(text, /The current stable version is Quill 7\.2\.1, released on 15 September 2026/);
    for (const junk of [/cookies/i, /Features/, /Support the latest/, /Share on Social/, /Quill Foundation/, /Quill 1\.0/, /position: fixed/]) assert.doesNotMatch(text, junk);
    assert.ok(dl.blocks.some((b) => b.h && b.t === 'Experimental builds'), 'headings are kept as headings');
    const wiki = WS.extract(webFixture('wiki.html'));
    const wtext = wiki.blocks.map((b) => b.t).join('\n');
    assert.ok(wiki.blocks.some((b) => b.t === '7.2.1 | 2026-09-15 | Current stable version (LTS)'), 'a table row is one "a | b | c" line');
    assert.deepEqual([wiki.published, wiki.newest], ['updated 2026-09-20', '2026-09-20'], 'from article:modified_time');
    assert.doesNotMatch(wtext, /last edited|Random article|1 History/, 'footer, navigation and the table of contents dropped');
    const blog = WS.extract(webFixture('blog.html'));
    assert.deepEqual([blog.published, blog.newest], ['published 2024-03-01', '2024-03-01']);
    assert.doesNotMatch(blog.blocks.map((b) => b.t).join('\n'), /Quill 5 review|Tags/, 'the related box and the navbar dropped');
    const timeOnly = WS.extract('<html><body><article><time datetime="1889-03-31">31 March 1889</time><p>The tower opened in 1889 and is 330 metres tall today.</p></article></body></html>');
    assert.deepEqual([timeOnly.published, timeOnly.newest], ['dated 1889-03-31', ''], 'a bare <time> is shown, never used as the page\'s own date');
  });

  test('webSearch.extract: linear on a hostile page (no closing ">", unclosed comment, CDATA, doctype, quote); the fixtures read exactly as before', () => {
    const WS = require(path.join(BUILD, 'webSearch.js'));
    const crypto = require('crypto');
    // b7829c2's output on the four fixtures (sha256 of the JSON, 16 hex): the linear tokenizer changed nothing on them.
    const before = { 'download.html': '836bb6510b6f5b37', 'wiki.html': '7c0651e02db870c4', 'blog.html': 'a05af86d0e097fe5', 'dictionary.html': 'fcf992a91d2635b9' };
    for (const [file, hash] of Object.entries(before)) {
      assert.equal(crypto.createHash('sha256').update(JSON.stringify(WS.extract(webFixture(file)))).digest('hex').slice(0, 16), hash, file);
    }
    // Pages are untrusted and this runs on the main process. Before: 64 KB of "<a" took 1.9 s, and the time grew
    // with the square of the size (a 2 MB page: about half an hour). Now each of these is a single pass.
    const hostile = {
      'no closing ">"': (/** @type {number} */ n) => '<a'.repeat(n / 2),
      'a tag name that never ends': (/** @type {number} */ n) => '<a' + 'b'.repeat(n),
      'unclosed comments': (/** @type {number} */ n) => '<!--'.repeat(n / 4),
      'unclosed CDATA': (/** @type {number} */ n) => '<![CDATA['.repeat(n / 9),
      'unclosed doctypes': (/** @type {number} */ n) => '<!doctype'.repeat(n / 9),
      'unclosed "<?"': (/** @type {number} */ n) => '<?'.repeat(n / 2),
      'unclosed quotes': (/** @type {number} */ n) => '<a x="'.repeat(n / 6),
    };
    for (const [name, make] of Object.entries(hostile)) {
      for (const [kb, limitMs] of [[64, 300], [2048, 4000]]) {
        const page = make(kb * 1024);
        const t0 = process.hrtime.bigint();
        WS.extract(page);
        const ms = Number(process.hrtime.bigint() - t0) / 1e6;
        assert.ok(ms < limitMs, `${name}, ${kb} KB: ${ms.toFixed(0)} ms (limit ${limitMs})`);
      }
    }
    const text = (/** @type {string} */ html) => WS.extract(html).blocks.map((b) => b.t);
    assert.deepEqual(text('<p>first 1</p><!-- a comment --><p>second 2</p><![CDATA[ x < y ]]><p>third 3</p>'), ['first 1', 'second 2', 'third 3']);
    assert.deepEqual(text('<p>kept 1</p><!-- never closed <p>hidden 2</p>'), ['kept 1'], 'an unclosed comment runs to the end of the page, as in a browser');
    assert.deepEqual(text('<p>kept 1</p><![CDATA[ never closed <p>hidden 2</p>'), ['kept 1']);
    // A stray quote in a tag (seen on a real page): the tag ends at its '>' and its text is read, no markup leaks.
    assert.deepEqual(text('<p><span style="color:#fff";font-size:1em;">Septembre 2026</span></p>'), ['Septembre 2026']);
  });

  test('webSearch.passages: each sentence counted once — the same passages as before, on the fixtures and on random text', () => {
    const WS = require(path.join(BUILD, 'webSearch.js'));
    // b7829c2's passages(), as it was: it re-split the growing part for every sentence (a 2 MB block of one-word
    // sentences: 1.2 s; now 0.15 s).
    const before = (/** @type {{t: string, h: boolean}[]} */ blocks, maxWords = 160, minWords = 60) => {
      /** @type {{text: string, head: string}[]} */ const out = []; /** @type {string[]} */ let cur = []; let words = 0; let head = '';
      const push = () => { if (cur.length) out.push({ text: cur.join('\n'), head }); cur = []; words = 0; };
      for (const b of blocks) {
        if (b.h) { push(); head = b.t.slice(0, 160); continue; }
        const w = b.t.split(/\s+/).length;
        if (w > maxWords) {
          push();
          let part = '';
          for (const s of b.t.split(/(?<=[.!?…])\s+/)) {
            if ((part + ' ' + s).split(/\s+/).length > maxWords && part) { out.push({ text: part.trim(), head }); part = ''; }
            part += ' ' + s;
          }
          if (part.trim()) out.push({ text: part.trim().slice(0, maxWords * 12), head });
          continue;
        }
        cur.push(b.t); words += w;
        if (words >= minWords) push();
      }
      push();
      return out;
    };
    for (const f of ['download.html', 'wiki.html', 'blog.html', 'dictionary.html']) {
      const blocks = WS.extract(webFixture(f)).blocks;
      assert.deepEqual(WS.passages(blocks), before(blocks), f);
      assert.deepEqual(WS.passages(blocks, 12, 4), before(blocks, 12, 4), `${f}, short passages`);
    }
    // Random blocks with every kind of white space at either end (the count must merge runs exactly as split does).
    let seed = 7;
    const rnd = () => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed / 2147483648; };
    const pick = (/** @type {string[]} */ a) => a[Math.floor(rnd() * a.length)];
    const WORDS = ['Quill', '7.2.1', 'stable', 'la', 'version', 'é', 'x', 'Ça'];
    const SEPS = [' ', ' ', ' ', '  ', '\t', '\n', ' ', ' \n '];
    const ENDS = ['', '', '', '.', '!', '?', '…', '...'];
    for (let i = 0; i < 400; i++) {
      /** @type {{t: string, h: boolean}[]} */ const blocks = [];
      for (let b = 0, nb = 1 + Math.floor(rnd() * 5); b < nb; b++) {
        if (rnd() < 0.15) { blocks.push({ t: `Heading ${b}`, h: true }); continue; }
        let t = rnd() < 0.2 ? pick(SEPS) : '';
        for (let w = 0, nw = Math.floor(rnd() * 300); w < nw; w++) t += pick(WORDS) + pick(ENDS) + pick(SEPS);
        blocks.push({ t: rnd() < 0.5 ? t.trimEnd() : t, h: false });
      }
      for (const [maxWords, minWords] of [[160, 60], [20, 5]]) {
        assert.deepEqual(WS.passages(blocks, maxWords, minWords), before(blocks, maxWords, minWords), `random case ${i} (${maxWords}/${minWords})`);
      }
    }
    // A loose bound, so the re-splitting loop cannot come back unnoticed: a page-cap block of 700k one-word sentences
    // (2026-10-06, this box: 0.15 s now, 1.15 s with the loop above).
    const block = [{ t: 'x. '.repeat(700_000).trim(), h: false }];
    const t0 = performance.now();
    assert.equal(WS.passages(block).length, 4403);
    const ms = performance.now() - t0;
    assert.ok(ms < 700, `700k one-word sentences: ${ms.toFixed(0)} ms (limit 700)`);
  });

  test('webSearch.rank on a stored SearXNG answer: the answer passage chosen, the budgets held, a page with no evidence dropped', () => {
    const WS = require(path.join(BUILD, 'webSearch.js'));
    const sx = JSON.parse(webFixture('searxng.json'));
    const picked = WS.pickPages(sx.results);
    assert.deepEqual(picked.map((r) => new URL(r.url).hostname), ['blog.example', 'quill.example', 'wiki.example', 'quill.example', 'slow.example', 'dictionary.example'],
      'SearXNG\'s order, the dictionary page last, at most two pages from one site (the forum, a third from quill.example, is left out), six in all');
    const files = { 'https://blog.example/2024/03/quill-6-is-here': 'blog.html', 'https://quill.example/download/': 'download.html', 'https://dictionary.example/definition/quill': 'dictionary.html', 'https://wiki.example/wiki/Quill_(editor)': 'wiki.html' };
    const pages = picked.map((r) => (files[r.url] ? { ok: true, url: r.url, ...WS.extract(webFixture(files[r.url])) } : { ok: false }));   // news and slow: not read
    const now = Date.parse('2026-10-05T12:00:00Z');
    for (const q of ['Quill latest stable version', 'Quill stable version', 'quill dernière version stable']) {
      const r = WS.rank(q, picked, pages, 5, { now });
      const links = r.out.map((o) => o.link);
      assert.ok(r.out.some((o) => o.snippet.includes('Quill 7.2.1')), `${q}: the answer is in what the model reads`);
      assert.ok(!links.includes('https://dictionary.example/definition/quill'), `${q}: the dictionary page has no evidence and is dropped`);
      assert.ok(!links.includes('https://quill.example/news/') && !links.includes('https://slow.example/quill-tips'), `${q}: unread pages with no evidence are dropped too`);
      assert.ok(r.tokens <= 3000, `${q}: ${r.tokens} tokens in all`);
      for (const o of r.out) assert.ok(WS.tokensOf(o.snippet) <= 800 + 10, `${q}: ${o.link} ${WS.tokensOf(o.snippet)} tokens`);
      assert.ok(r.out.every((o) => o.title && o.link.startsWith('https://')));
    }
    const wikiAll = WS.tokensOf(pages[picked.findIndex((r) => r.url.includes('wiki.example'))].blocks.map((b) => b.t).join('\n'));
    const wikiOut = WS.rank('quill dernière version stable', picked, pages, 5, { now }).out.find((o) => o.link.includes('wiki.example'));
    assert.ok(wikiAll > 850 && WS.tokensOf(wikiOut.snippet) <= 810, `the long page (${wikiAll} tokens) is cut to its best passages (${WS.tokensOf(wikiOut.snippet)})`);
    assert.match(wikiOut.snippet, /^\(updated 2026-09-20\)/, 'the page\'s date leads its snippet');
    // A search whose pages all failed still answers with the engines' own snippets.
    const none = WS.rank('Quill latest stable version', picked, picked.map(() => ({ ok: false })), 5, { now });
    assert.ok(none.out.length >= 1 && none.out[0].snippet.includes('Quill'));
  });

  test('webSearch.rank: when the question asks for the latest, a page dated over a year ago comes after current ones', () => {
    const WS = require(path.join(BUILD, 'webSearch.js'));
    const sx = JSON.parse(webFixture('searxng.json'));
    const picked = WS.pickPages(sx.results);
    const files = { 'https://blog.example/2024/03/quill-6-is-here': 'blog.html', 'https://quill.example/download/': 'download.html', 'https://wiki.example/wiki/Quill_(editor)': 'wiki.html' };
    const pages = picked.map((r) => (files[r.url] ? { ok: true, url: r.url, ...WS.extract(webFixture(files[r.url])) } : { ok: false }));
    const first = (q, now) => new URL(WS.rank(q, picked, pages, 5, { now: Date.parse(now) }).out[0].link).hostname;
    const order = (q, now) => WS.rank(q, picked, pages, 5, { now: Date.parse(now) }).out.map((o) => new URL(o.link).hostname);
    // Without a recency word the stale 2024 blog post, stuffed with the question's words, ranks first ...
    assert.equal(first('Quill stable version', '2026-10-05'), 'blog.example');
    // ... with one, it goes after the pages updated this year — in English and in French.
    for (const q of ['Quill latest stable version', 'quill dernière version stable', 'Quill stable version now', 'version actuelle de Quill stable', 'Quill stable version aujourd’hui']) {
      const o = order(q, '2026-10-05');
      assert.notEqual(o[0], 'blog.example', q);
      assert.equal(o[o.length - 1], 'blog.example', `${q}: ${o.join(', ')}`);
    }
    // The rule follows the page's date, not the words alone: in June 2024 that post was current.
    assert.equal(first('Quill latest stable version', '2024-06-01'), 'blog.example');
  });

  test('webSearch.rank: on a version question, a line with a version number next to "current", "stable", "LTS"… survives the cut', () => {
    const WS = require(path.join(BUILD, 'webSearch.js'));
    const advice = 'Picking the latest stable version of Quill matters: the latest stable version is the one to install, and a stable version gets the fixes first. Use the latest stable version in class.';
    const read = (/** @type {string} */ line, /** @type {string} */ q, newest = '') => {
      const picked = [{ url: 'https://quill.example/releases/', title: 'Quill releases', content: '' }, { url: 'https://blog.example/quill', title: 'Which Quill to install', content: '' }];
      const page = (/** @type {number} */ i, /** @type {{t: string, h: boolean}[]} */ blocks, nw = '') => ({ ok: true, url: picked[i].url, title: picked[i].title, published: '', newest: nw, description: '', blocks });
      const pages = [
        page(0, [{ t: 'Releases', h: true }, { t: line, h: false }, { t: 'Older', h: true }, { t: 'Every Quill version ever released can be downloaded from the archive page.', h: false }], newest),
        page(1, [{ t: 'Advice', h: true }, { t: advice, h: false }, { t: 'More', h: true }, { t: advice.replace('in class', 'at home'), h: false }]),
      ];
      return WS.rank(q, picked, pages, 5, { now: Date.parse('2026-10-06') }).out.some((o) => o.snippet.includes(line));
    };
    // The blog's passages, full of the question's words, set the bar; the releases line names the version.
    assert.equal(read('Quill 7.2.1 (current stable), 15 September 2026.', 'Quill latest stable version'), true, 'the version line is read');
    assert.equal(read('Quill (current stable), 15 September 2026.', 'Quill latest stable version'), false, 'the same line without a version number is cut: the number is what counts');
    // A dotted date is not a version number (it was: "06.10.2026" lifted this line like "7.2.1").
    assert.equal(read('Quill (current stable), 06.10.2026.', 'Quill latest stable version'), false, 'a dotted date is not boosted');
    // A stale page's line counts half and is not lifted back: on a page updated this year it is read, on one last
    // updated in 2024 it is cut (doubled, it passed the bar a fresh page's passage sets).
    const line = 'Quill 7.2.1 (latest stable), 15 September 2026.';
    assert.equal(read(line, 'Quill latest stable version', '2026-09-15'), true, 'a fresh page\'s version line is read');
    assert.equal(read(line, 'Quill latest stable version', '2024-01-10'), false, 'a stale page\'s version line does not outrank the fresh passages');
  });

  test('webSearch.rank: the "now" words say when, not what — they no longer pull a page whose title holds them', () => {
    const WS = require(path.join(BUILD, 'webSearch.js'));
    // The live replay (2026-10-06): with the dictionaries gone, "aujourd'hui" put a TV show above the minister's page.
    const picked = [{ url: 'https://ministere.example/ministre', title: 'Ministère de la Culture — la ministre', content: '' },
      { url: 'https://podcasts.example/show', title: "Ça commence aujourd'hui", content: '' }];
    const page = (/** @type {number} */ i, /** @type {string[]} */ texts) => ({ ok: true, url: picked[i].url, title: picked[i].title, published: '', newest: '', description: '',
      blocks: texts.flatMap((t, k) => [{ t: `Part ${k}`, h: true }, { t, h: false }]) });
    // Many passages share "ministre" and "Culture" (common, so they weigh little); the show's title alone holds the rare
    // "aujourd'hui" — as a term it put every passage of the show first and the minister's page under the floor.
    const pages = [
      page(0, ['Catherine Pégard est ministre de la Culture depuis le 26 février 2026.', 'La ministre de la Culture présente le budget du ministère.',
        'Le ministre de la Culture de 1959 à 1969 fut André Malraux.', 'Jack Lang, ministre de la Culture, lance la Fête de la musique en 1982.',
        'Le ministère de la Culture compte des directions régionales.', 'La ministre de la Culture préside la commission du patrimoine.']),
      page(1, ["Tous les jours, l'émission accueille des invités qui racontent leur histoire, diffusée à 13h55.", 'Des témoignages forts, du lundi au vendredi, à 13h55.']),
    ];
    const r = WS.rank("Qui est ministre de la Culture en France aujourd'hui ?", picked, pages, 5, { now: Date.parse('2026-10-06') });
    assert.ok(r.out[0].link === picked[0].url && /Pégard/.test(r.out[0].snippet), JSON.stringify(r.out.map((o) => o.link)));
    assert.ok(!r.out.some((o) => o.link === picked[1].url), 'the show has no evidence once "aujourd\'hui" is not a search term');
    // The same word with a typographic apostrophe (’, as phones and word processors type it; ‘ and ʼ too).
    for (const apo of ['’', '‘', 'ʼ']) {
      const typed = WS.rank(`Qui est ministre de la Culture en France aujourd${apo}hui ?`, picked, pages, 5, { now: Date.parse('2026-10-06') });
      assert.deepEqual(typed.out.map((o) => o.link), r.out.map((o) => o.link), `aujourd${apo}hui is a "now" word too`);
    }
    // A question made only of such words still ranks (on them).
    assert.ok(WS.rank("aujourd'hui", picked, pages, 5).out.length >= 1);
  });

  test('webSearch.pickPages: dictionary and translation pages come after every other result — read only when nothing else came back', () => {
    const WS = require(path.join(BUILD, 'webSearch.js'));
    const dictionaries = ['https://www.linguee.fr/anglais-francais/traduction/latest.html', 'https://www.larousse.fr/dictionnaires/francais/combien/17379',
      'https://dictionnaire.lerobert.com/definition/qui', 'https://www.wordreference.com/enfr/latest', 'https://context.reverso.net/traduction/anglais-francais/latest',
      'https://fr.wiktionary.org/wiki/vainqueur', 'https://translate.google.com/?sl=en&tl=fr', 'https://www.deepl.com/translator',
      'https://dictionary.cambridge.org/dictionary/english/latest', 'https://www.merriam-webster.com/dictionary/latest', 'https://www.dictionary.com/browse/latest',
      'https://www.collinsdictionary.com/dictionary/english/latest', 'https://leconjugueur.lefigaro.fr/conjugaison/verbe/renouveler.html',
      // seen in the re-check's French searches, from a question's "qui", "quel" or "combien"
      'https://www.lalanguefrancaise.com/dictionnaire/definition/qui', 'https://www.dictionnaire-academie.fr/article/A9Q0222', 'https://www.linternaute.fr/dictionnaire/fr/definition/qui/',
      'https://www.le-dictionnaire.com/definition/combien', 'https://www.projet-voltaire.fr/regles-orthographe/quel-quelle-qu-elle/', 'https://conjugaison.bescherelle.com/verbes/renouveler'];
    const others = ['https://www.blender.org/download/', 'https://www.larousse.fr/encyclopedie/divers/Tour_de_France/147506', 'https://en.wikipedia.org/wiki/Blender_(software)',
      'https://news.example/2026/10/translation-ai-startup-raises', 'https://dictionary-of-things.example/x', 'https://a.example/1', 'https://c.example/3'];
    const r = (/** @type {string} */ url) => ({ url, title: url, content: '' });
    // SearXNG's order mixes them; the six slots go to the others, in SearXNG's order (Larousse's encyclopedia is not its
    // dictionary; a slug or a host that only contains the word is not one either).
    const mixed = dictionaries.flatMap((d, i) => [d, others[i]].filter(Boolean)).map(r);
    assert.deepEqual(WS.pickPages(mixed).map((x) => x.url), others.slice(0, 6));
    // Nothing else came back (a question about a word): the dictionaries are read, two per site at most as ever.
    assert.deepEqual(WS.pickPages(dictionaries.map(r)).map((x) => x.url), dictionaries.slice(0, 6));
    assert.deepEqual(WS.pickPages([dictionaries[0], others[4]].map(r)).map((x) => x.url), [others[4], dictionaries[0]]);
    // One by one (2026-10-06): a dictionary's NAME is a host label, its WORD a folder; a translation API's docs and a
    // dictionary type's page keep their slot, and the French sites the stored searches held still go last.
    const last = (/** @type {string} */ url) => WS.pickPages([url, 'https://neutral.example/'].map(r))[0].url !== url;
    const docs = ['https://cloud.google.com/translate/docs/overview', 'https://docs.aws.amazon.com/translate/latest/dg/what-is.html',
      'https://learn.microsoft.com/en-us/azure/ai-services/translator/overview', 'https://docs.djangoproject.com/en/5.2/topics/i18n/translation/',
      'https://developer.apple.com/documentation/swift/dictionary', 'https://support.google.com/translate/answer/6350850'];
    for (const url of [...docs, ...others]) assert.equal(last(url), false, `${url} keeps its slot`);
    const french = ['https://www.lalanguefrancaise.com/conjugaison', 'https://www.lalanguefrancaise.com/orthographe/nouvel-ou-nouveau-orthographe',
      'https://www.xn--cours-franais-rgb.fr/francais/orthographe/homophones/quel-quelle-qu-elle-qu-elles/', 'https://www.cnrtl.fr/definition/qui',
      'https://dictionnaire.reverso.net/francais-definition/qui', 'https://www.larousse.fr/conjugaison/francais/renouveler/7339'];
    for (const url of [...dictionaries, ...french]) assert.equal(last(url), true, `${url} goes last`);
  });

  test('/web/search: the bearer, the Host, POST only, the body cap; SearXNG down or silent is answered within the deadline', async () => {
    const WS = require(path.join(BUILD, 'webSearch.js'));
    const http = require('http');
    // A port nothing listens on, and a SearXNG that accepts and never answers.
    const gone = await new Promise((resolve) => { const s = http.createServer(); s.listen(0, '127.0.0.1', () => { const p = s.address().port; s.close(() => resolve(p)); }); });
    const silent = await serve({ '/search': () => { /* never answers */ } });
    let searxng = `http://127.0.0.1:${gone}`;
    /** @type {any[]} */ const calls = [];
    const deps = { token: 'web-token', version: '0', tools: () => MCP.TOOLS, call: async () => ({ text: '' }),
      webSearch: (q, n) => { calls.push([q, n]); return WS.searchAndRead(q, n, { searxngUrl: searxng, deadlineMs: 600 }); } };
    const srv = await MCP.startMcpServer(deps, 0);
    const port = srv.address().port;
    const raw = (/** @type {Record<string, string>} */ headers, /** @type {string} */ body, method = 'POST') => new Promise((resolve) => {
      const req = http.request({ host: '127.0.0.1', port, path: '/web/search', method, headers: { host: `127.0.0.1:${port}`, 'content-type': 'application/json', ...headers } },
        (res) => { let t = ''; res.on('data', (c) => { t += c; }); res.on('end', () => resolve({ status: res.statusCode, body: t })); });
      req.on('error', (e) => resolve({ status: 0, error: e.code }));
      req.end(body);
    });
    const auth = { authorization: 'Bearer web-token' };
    try {
      assert.equal((await raw({}, '{"query":"x"}')).status, 401);
      assert.equal((await raw({ authorization: 'Bearer wrong-token' }, '{"query":"x"}')).status, 401);
      assert.equal((await raw({ ...auth, host: `evil.example:${port}` }, '{"query":"x"}')).status, 403, 'a rebound name is refused, bearer or not');
      assert.equal((await raw(auth, '', 'GET')).status, 405);
      assert.equal((await raw(auth, 'not json')).status, 400);
      assert.equal((await raw(auth, '{"count":3}')).status, 400, 'no query');
      const big = await raw(auth, JSON.stringify({ query: 'x'.repeat(100 * 1024) }));
      assert.ok(big.status === 413 || big.status === 0, `over 64 KB: refused (${big.status || big.error})`);
      assert.equal(calls.length, 0, 'nothing above reached the search');
      let t0 = Date.now();
      let r = await raw(auth, JSON.stringify({ query: 'quill', count: 50 }));
      assert.equal(r.status, 502, 'SearXNG down: an error Open WebUI reads as no results ' + JSON.stringify(r));
      assert.ok(Date.now() - t0 < 2000, 'and at once');
      assert.deepEqual(calls[0], ['quill', 10], 'the count is capped');
      searxng = `http://127.0.0.1:${silent.port}`;
      t0 = Date.now();
      r = await raw(auth, JSON.stringify({ query: 'quill' }));
      const took = Date.now() - t0;
      assert.equal(r.status, 502);
      assert.ok(took >= 500 && took < 2500, `a silent SearXNG is answered at the deadline (${took} ms), never left hanging`);
      assert.doesNotMatch(r.body, /quill/, 'the error never carries the question');
      // The MCP door on the same listener is unchanged; a listener without webSearch has no /web/search.
      const bare = await MCP.startMcpServer({ token: 't', version: '0', tools: () => MCP.TOOLS, call: async () => ({ text: '' }) }, 0);
      try {
        const res = await fetch(`http://127.0.0.1:${bare.address().port}/web/search`, { method: 'POST', headers: { authorization: 'Bearer t' }, body: '{"query":"x"}' });
        assert.equal(res.status, 404);
      } finally { bare.close(); }
    } finally { srv.close(); silent.close(); }
  });

  test('web search end to end: a mock SearXNG and fixture pages on 127.0.0.1, through the listener, within the deadline', async () => {
    const WS = require(path.join(BUILD, 'webSearch.js'));
    const zlib = require('zlib');
    const html = (/** @type {string} */ name, gzip = false) => (_q, res) => {
      res.writeHead(200, { 'content-type': 'text/html; charset=utf-8', ...(gzip ? { 'content-encoding': 'gzip' } : {}) });
      res.end(gzip ? zlib.gzipSync(webFixture(name)) : webFixture(name));
    };
    /** @type {any} */ let asked = null;
    const pagesSrv = await serve({ '/download': html('download.html'), '/wiki': html('wiki.html', true), '/blog': html('blog.html'), '/news': html('download.html'), '/slow': () => { /* never answers */ } });
    // The stored SearXNG answer, its pages moved onto the fixture server: two "sites" (127.0.0.1 and localhost) of two pages each.
    const at = { 'blog.example': 'localhost', 'quill.example/download': '127.0.0.1', 'wiki.example': '127.0.0.1', 'quill.example/news': '127.0.0.1', 'slow.example': 'localhost' };
    const pathOf = { 'blog.example': '/blog', 'quill.example/download': '/download', 'wiki.example': '/wiki', 'quill.example/news': '/news', 'slow.example': '/slow' };
    const sx = JSON.parse(webFixture('searxng.json'));
    sx.results = sx.results.flatMap((r) => {
      const k = Object.keys(at).find((key) => r.url.includes(key));
      return k ? [{ ...r, url: `http://${at[k]}:${pagesSrv.port}${pathOf[k]}` }] : [];
    });
    const searx = await serve({ '/search': (req, res) => {
      asked = Object.fromEntries(new URL(req.url, 'http://x').searchParams);
      res.writeHead(200, { 'content-type': 'application/json' }); res.end(JSON.stringify(sx));
    } });
    const srv = await MCP.startMcpServer({ token: 'e2e', version: '0', tools: () => MCP.TOOLS, call: async () => ({ text: '' }),
      // loopback allowed ONLY here: the fixture pages live on this machine
      webSearch: (q, n) => WS.searchAndRead(q, n, { searxngUrl: `http://127.0.0.1:${searx.port}/`, deadlineMs: 2500, allowLoopback: true }) }, 0);
    try {
      const t0 = Date.now();
      const res = await fetch(`http://127.0.0.1:${srv.address().port}/web/search`, { method: 'POST', headers: { authorization: 'Bearer e2e', 'content-type': 'application/json' }, body: JSON.stringify({ query: 'Quill latest stable version', count: 5 }) });
      const took = Date.now() - t0;
      assert.equal(res.status, 200);
      const out = await res.json();
      assert.deepEqual(asked, { q: 'Quill latest stable version', format: 'json', language: 'auto', safesearch: '1' });
      assert.ok(Array.isArray(out) && out.length >= 2 && out.length <= 5);
      for (const o of out) assert.deepEqual(Object.keys(o).sort(), ['link', 'snippet', 'title'], 'Open WebUI\'s external-search contract');
      assert.ok(out.some((o) => /The current stable version is Quill 7\.2\.1/.test(o.snippet)), 'read from the page, not the engine\'s snippet');
      assert.ok(out.some((o) => o.link.endsWith('/wiki') && /7\.2\.1 \| 2026-09-15/.test(o.snippet)), 'the gzipped page was read and its table kept');
      assert.ok(!/blog$/.test(out[0].link), 'the stale post does not lead');
      assert.ok(took < 2500 + 1500, `answered within the deadline although one page never answers (${took} ms)`);
      const paths = pagesSrv.seen.map((s) => s.path).sort();
      assert.deepEqual(paths, ['/blog', '/download', '/slow', '/wiki'], 'two pages a site: the third from 127.0.0.1 (/news) is never asked');
      assert.ok(pagesSrv.seen.some((s) => s.host === `localhost:${pagesSrv.port}`), 'a page found by name went through DNS and the pinned connection');
    } finally { srv.close(); searx.close(); pagesSrv.close(); }
  });

  test('web search: the pages are read and ranked in a worker — a hostile 2 MB page never holds the main thread; a late worker leaves the snippets', async () => {
    const WS = require(path.join(BUILD, 'webSearch.js'));
    // 2 MB of "<a" (the page cap) gives no text and takes 0.8 s to read: on the main thread until 2026-10-06.
    const hostile = Buffer.from('<a'.repeat(1024 * 1024));
    const pagesSrv = await serve({
      '/hostile': (_q, res) => { res.writeHead(200, { 'content-type': 'text/html' }); res.end(hostile); },
      '/download': (_q, res) => { res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' }); res.end(webFixture('download.html')); },
    });
    const results = [{ url: `http://127.0.0.1:${pagesSrv.port}/hostile`, title: 'Quill', content: 'Quill, a text editor.' },
      { url: `http://localhost:${pagesSrv.port}/download`, title: 'Download Quill', content: 'Download Quill for Windows.' }];
    const searx = await serve({ '/search': (_q, res) => { res.writeHead(200, { 'content-type': 'application/json' }); res.end(JSON.stringify({ results })); } });
    const ask = (/** @type {number} */ workMs) => WS.searchAndRead('Quill latest stable version', 5, { searxngUrl: `http://127.0.0.1:${searx.port}`, deadlineMs: 5000, allowLoopback: true, workMs });
    try {
      // The longest the main thread went without a turn of its event loop while the search ran.
      let last = performance.now(); let longest = 0; let spin = true;
      const tick = () => { const t = performance.now(); longest = Math.max(longest, t - last); last = t; if (spin) setImmediate(tick); };
      setImmediate(tick);
      const out = await ask(30_000).finally(() => { spin = false; });
      // 0.8 s when it is read there. 106 ms were seen on a busy Mac of GitHub, for nothing of ours (2026-12-31): 300 tells the two apart.
      assert.ok(longest < 300, `the main thread was held ${longest.toFixed(0)} ms at most (limit 300)`);
      assert.ok(out.some((o) => /The current stable version is Quill 7\.2\.1/.test(o.snippet)), 'the other page was read, in the worker');
      // A worker that has not answered in time: the engines' own snippets, as when no page could be read.
      const late = await ask(1);
      assert.deepEqual(late.map((o) => o.snippet).sort(), ['Download Quill for Windows.', 'Quill, a text editor.']);
    } finally { pagesSrv.close(); searx.close(); }
  });

  test('web search: main reads at most 4 MB of the farm\'s search answer — bigger, or endless, fails as "not JSON" at once', async () => {
    const WS = require(path.join(BUILD, 'webSearch.js'));
    const big = JSON.stringify({ results: [], pad: 'x'.repeat(5 * 1024 * 1024) });   // valid JSON, over the cap
    const chunk = Buffer.alloc(64 * 1024, 'x');
    const searx = await serve({ '/search': (req, res) => {
      const q = new URL(req.url, 'http://x').searchParams.get('q');
      res.writeHead(200, { 'content-type': 'application/json' });
      if (q === 'big') return res.end(big);
      if (q === 'small') return res.end(JSON.stringify({ results: [] }));
      res.write('{"results":[], "pad":"');   // endless: writes as long as the client reads
      const more = () => { while (!res.destroyed && res.write(chunk)) { /* until the buffer is full */ } if (!res.destroyed) res.once('drain', more); };
      more();
    } });
    const ask = (/** @type {string} */ q) => WS.searchAndRead(q, 5, { searxngUrl: `http://127.0.0.1:${searx.port}`, deadlineMs: 8000 });
    try {
      await assert.rejects(ask('big'), /did not answer in JSON/);
      const t0 = Date.now();
      await assert.rejects(ask('endless'), /did not answer in JSON/);
      assert.ok(Date.now() - t0 < 3000, `an endless answer is cut at 4 MB, not at the 6 s time limit (${Date.now() - t0} ms)`);
      assert.deepEqual(await ask('small'), [], 'an ordinary answer still reads');
    } finally { searx.close(); }
  });

  test('configBridge web search: through main while the listener is up, else OWUI\'s own searxng engine with the measured knobs', () => {
    const base = { endpoint: 'http://10.0.0.5:4000/v1', dataDir: tempDir('web'), searxngUrl: 'http://10.0.0.5:8888/' };
    const keys = ['ENABLE_WEB_SEARCH', 'WEB_SEARCH_ENGINE', 'SEARXNG_QUERY_URL', 'SEARXNG_LANGUAGE', 'EXTERNAL_WEB_SEARCH_URL', 'EXTERNAL_WEB_SEARCH_API_KEY',
      'WEB_SEARCH_RESULT_COUNT', 'WEB_SEARCH_CONCURRENT_REQUESTS', 'WEB_FETCH_MAX_CONTENT_LENGTH', 'WEB_LOADER_ENGINE', 'EXTERNAL_WEB_LOADER_URL'];
    const web = (env) => Object.fromEntries(keys.filter((k) => env[k] !== undefined).map((k) => [k, env[k]]));
    try {
      CB.setComputerMcp(null);   // the port was taken: OWUI asks SearXNG itself
      assert.deepEqual(web(CB.buildSidecarEnv(base)), {
        ENABLE_WEB_SEARCH: 'true', WEB_SEARCH_ENGINE: 'searxng', SEARXNG_QUERY_URL: 'http://10.0.0.5:8888/search?q=<query>', SEARXNG_LANGUAGE: 'auto',
        WEB_SEARCH_RESULT_COUNT: '5', WEB_SEARCH_CONCURRENT_REQUESTS: '10', WEB_FETCH_MAX_CONTENT_LENGTH: '12000',
      });
      CB.setComputerMcp({ url: 'http://127.0.0.1:41995/mcp', token: 'install-token' });
      const env = CB.buildSidecarEnv(base);
      assert.deepEqual(web(env), {
        ENABLE_WEB_SEARCH: 'true', WEB_SEARCH_ENGINE: 'external', EXTERNAL_WEB_SEARCH_URL: 'http://127.0.0.1:41995/web/search', EXTERNAL_WEB_SEARCH_API_KEY: 'install-token',
        WEB_SEARCH_RESULT_COUNT: '5', WEB_SEARCH_CONCURRENT_REQUESTS: '10', WEB_FETCH_MAX_CONTENT_LENGTH: '12000',
      }, 'no external page loader: attaching a LAN page keeps working (ENABLE_LOCAL_WEB_FETCH)');
      assert.equal(env.ENABLE_LOCAL_WEB_FETCH, 'true');
      assert.deepEqual(web(CB.buildSidecarEnv({ ...base, searxngUrl: null })), {}, 'a farm without SearXNG: no web search at all');
    } finally { CB.setComputerMcp(null); }
  });

  test('serial (critic S2, S4): serial only for the app\'s own page; no device pre-granted; everything else as Electron\'s default', () => {
    stubElectron();
    const S = require(path.join(BUILD, 'serial.js'));
    /** @type {any} */ let check = null;
    let deviceHandler = false;
    const ses = /** @type {any} */ ({
      setPermissionCheckHandler: (/** @type {any} */ fn) => { check = fn; },
      setDevicePermissionHandler: () => { deviceHandler = true; },
      on: () => {},
    });
    S.configureSerial(ses);
    assert.equal(check(null, 'serial', 'file:///', { securityOrigin: 'file:///' }), true, 'the app page may use serial');
    assert.equal(check(null, 'serial', 'null', { securityOrigin: 'null' }), false, 'the sandbox guest may not');
    assert.equal(check(null, 'deprecated-sync-clipboard-read', 'file:///', { securityOrigin: 'file:///' }), false);
    assert.equal(check(null, 'media', 'file:///', { securityOrigin: 'file:///' }), true, 'the rest stays as it was');
    assert.equal(deviceHandler, false, 'no device permission handler: a board is usable only once a person picked it');
    // The microphone and camera (2026-09-28): only the app's own page may ask.
    assert.equal(S.grantRequest('media', 'file:///C:/app/renderer/index.html'), true);
    assert.equal(S.grantRequest('media', 'null'), false, 'not the sandbox guest');
    assert.equal(S.grantRequest('media', 'http://127.0.0.1:8080/'), false, 'not a served page');
    assert.equal(S.grantRequest('notifications', 'http://x/'), true, 'the rest as Electron without a handler');
  });

  // ---------------------------------------------------------------- review 2026-11-05: the client's main process
  // index.ts cannot be loaded without Electron: its pure parts are tested here, and its wiring read from the source.
  const indexSrc = () => fs.readFileSync(path.join(SRC, 'index.ts'), 'utf8');
  /** index.ts's `ipcMain.handle(name, …)`, up to the next handler. */
  const handlerSrc = (/** @type {string} */ name) => {
    const src = indexSrc();
    const at = src.indexOf(`ipcMain.handle('${name}'`);
    assert.ok(at > 0, `the ${name} handler moved`);
    const end = src.indexOf('ipcMain.handle(', at + 20);
    return src.slice(at, end > at ? end : undefined);
  };

  test('the sandbox runner is the app\'s own file whatever the case of the drive letter: c:\\ against Chromium\'s C:/ (review 2026-11-15)', () => {
    const U = require(path.join(BUILD, 'util.js'));
    const { pathToFileURL } = require('node:url');
    const sep = String.fromCharCode(92);
    // What pathToFileURL makes of an app path typed in lowercase, and what Chromium reports for the same frame.
    const fromApp = pathToFileURL(['c:', 'Users', 'a', 'shell', 'renderer', 'chat', 'sandbox', 'runner.html'].join(sep)).href;
    const fromChromium = 'file:///C:/Users/a/shell/renderer/chat/sandbox/runner.html';
    if (process.platform === 'win32') assert.notEqual(fromApp, fromChromium, 'the two spellings this test is about');
    assert.equal(U.sameFileUrl(fromChromium, 'file:///c:/Users/a/shell/renderer/chat/sandbox/runner.html', 'win32'), true, 'the drive letter');
    assert.equal(U.sameFileUrl(fromChromium + '?r=1#x', 'file:///c:/users/a/shell/renderer/chat/sandbox/runner.html', 'win32'), true, 'query, hash and folder case aside');
    assert.equal(U.sameFileUrl('file:///C:/Users/a/projects/p/sandbox/runner.html', fromChromium, 'win32'), false, 'a project\'s own runner.html is not the app\'s');
    assert.equal(U.sameFileUrl('file:///home/a/Runner.html', 'file:///home/a/runner.html', 'linux'), false, 'elsewhere, case counts');
    assert.equal(U.sameFileUrl('', fromChromium, 'win32'), false);
    assert.equal(U.sameFileUrl(undefined, undefined, 'win32'), false, 'nothing is never a match');
    // Since VIBE_PAGE_PLAN step 2 (2026-11-18) the rule is pageWindow.ts `frameAllowed`, for both app windows.
    const src = indexSrc();
    const rule = fs.readFileSync(path.join(SRC, 'pageWindow.ts'), 'utf8');
    assert.ok(rule.includes('if (sameFileUrl(u, runnerUrl)) return true;'), 'the frame veto compares with sameFileUrl');
    assert.ok(rule.includes('if (isMainFrame) return sameFileUrl(u, pageUrl);'), 'and so does the main frame\'s');
    assert.ok(src.includes("if (!frameAllowed(String(e.url || ''), e.isMainFrame, INDEX_URL, runnerUrl(), serves)) e.preventDefault();"), 'the main window uses it');
    assert.ok(src.includes("if (!frameAllowed(String(e.url || ''), e.isMainFrame, pageUrl, runnerUrl())) e.preventDefault();"), 'the page window too, with no IDE preview');
  });

  test('D-C7: a window is brought forward out of the taskbar, shown and focused, by the one function main uses for it', () => {
    const U = require(path.join(BUILD, 'util.js'));
    /** A window stub that records what was asked of it, in order. */
    const stub = (/** @type {{minimized?: boolean, destroyed?: boolean}} */ o) => {
      const calls = /** @type {string[]} */ ([]);
      return {
        calls,
        isDestroyed: () => !!o.destroyed,
        isMinimized: () => !!o.minimized,
        restore: () => { calls.push('restore'); },
        show: () => { calls.push('show'); },
        focus: () => { calls.push('focus'); },
      };
    };
    const min = stub({ minimized: true });
    assert.equal(U.bringForward(min), true);
    assert.deepEqual(min.calls, ['restore', 'show', 'focus'], 'a minimized window comes out of the taskbar first');
    const behind = stub({});
    assert.equal(U.bringForward(behind), true);
    assert.deepEqual(behind.calls, ['show', 'focus'], 'one behind others is shown and focused');
    const gone = stub({ destroyed: true });
    assert.equal(U.bringForward(gone), false);
    assert.deepEqual(gone.calls, [], 'a closed window is left alone');
    assert.equal(U.bringForward(null), false, 'no window, nothing');
    // The notification's door: the window that asked, through this function (the harness's p2-notify-forward runs it).
    const h = handlerSrc('window-forward');
    assert.ok(h.includes('bringForward(BrowserWindow.fromWebContents(e.sender))'), 'only the asking window comes forward');
    const src = indexSrc();
    const second = src.slice(src.indexOf("app.on('second-instance'"), src.indexOf("app.on('second-instance'") + 200);
    assert.ok(second.includes('bringForward(win)'), 'a second launch surfaces the window the same way');
    assert.ok(fs.readFileSync(path.join(SRC, 'pageWindow.ts'), 'utf8').includes('bringForward(pageWin)'), 'and so does the page window');
    assert.ok(fs.readFileSync(path.join(SHELL, 'src', 'preload', 'index.ts'), 'utf8')
      .includes("appWindow: { forward: () => ipcRenderer.invoke('window-forward'), endGuest: (name: string) => ipcRenderer.sendSync('window-end-guest', name) }"), 'the preload door is the one the chat looks for');
  });

  test('SHM-1: a new window Open WebUI opens goes to the system browser (its own pages excepted), and its microphone, camera and clipboard are only for its own origin', () => {
    const U = require(path.join(BUILD, 'util.js'));
    const owui = 'http://127.0.0.1:8080';
    assert.equal(U.sameOrigin('http://127.0.0.1:8080/api/v1/files/x/content', owui), true);
    assert.equal(U.sameOrigin('http://127.0.0.1:8080/', owui), true, 'a trailing slash is the same origin');
    assert.equal(U.sameOrigin('http://127.0.0.1:8080/', 'http://127.0.0.1:808'), false, 'a prefix of it is not');
    assert.equal(U.sameOrigin('http://127.0.0.1:8081/', owui), false, 'another port');
    assert.equal(U.sameOrigin('http://localhost:8080/', owui), false, 'another host name');
    assert.equal(U.sameOrigin('https://example.org/', owui), false);
    assert.equal(U.sameOrigin('about:blank', 'about:blank'), false, 'no origin of its own never matches');
    assert.equal(U.sameOrigin('http://127.0.0.1:8080/', null), false, 'Open WebUI not ready: nothing is its own');
    assert.equal(U.sameOrigin(undefined, owui), false);
    const src = indexSrc();
    assert.ok(src.includes("if (wc.getType() !== 'webview') return;\n    keepOwuiLinks(wc);"),
      'every webview guest gets a handler: the window\'s own never sees its popups');
    const keep = src.slice(src.indexOf('function keepOwuiLinks'), src.indexOf("app.on('web-contents-created'"));
    assert.ok(keep.includes("if (sameOrigin(url, sidecar.getState().url) || sameOrigin(url, OWUI_COMMUNITY)) return { action: 'allow' };"),
      'Open WebUI\'s own page (a file it shows) stays where it is signed in, and its community site keeps the window "Share" posts into');
    assert.ok(src.includes("const OWUI_COMMUNITY = 'https://openwebui.com';"), 'the community site, exactly (https, no other host)');
    assert.equal(U.sameOrigin('https://openwebui.com/tools/create', 'https://openwebui.com'), true);
    assert.equal(U.sameOrigin('https://openwebui.com.evil.example/x', 'https://openwebui.com'), false, 'a look-alike host is not it');
    assert.equal(U.sameOrigin('http://openwebui.com/x', 'https://openwebui.com'), false, 'nor plain http');
    assert.ok(keep.includes('shell.openExternal(url);') && keep.includes("return { action: 'deny' };"), 'any other: the system browser, never an app window');
    assert.ok(keep.includes("wc.on('did-create-window', (child) => keepOwuiLinks(child.webContents));"), 'and a window it opened keeps the rule');
    const perms = src.slice(src.indexOf('function configureWebviewPermissions'), src.indexOf('// --- IPC'));
    assert.ok(perms.includes('const fromOwui = (url: string | undefined) => sameOrigin(url, sidecar.getState().url);'));
    assert.ok(perms.includes('callback(OWUI_ALLOWED_PERMS.has(permission) && fromOwui(details?.requestingUrl));'), 'the request handler checks the origin');
    assert.ok(perms.includes('setPermissionCheckHandler((_wc, permission, requestingOrigin) => OWUI_ALLOWED_PERMS.has(permission) && fromOwui(requestingOrigin));'), 'and so does the check handler');
  });

  test('TRUST-1: every address a farm advertises is rebuilt on the host it was reached at', () => {
    const { onHost, pinAddresses } = require(path.join(BUILD, 'discovery.js'));
    assert.equal(onHost('http://10.0.0.5:8890', '10.0.0.5'), 'http://10.0.0.5:8890', 'the usual case: not a byte changes');
    assert.equal(onHost('http://203.0.113.9:8890', '10.0.0.5'), 'http://10.0.0.5:8890', 'another host: replaced, no slash added');
    assert.equal(onHost('http://203.0.113.9:8880/v1?x=1', '10.0.0.5'), 'http://10.0.0.5:8880/v1?x=1', 'scheme, port, path and query stay');
    assert.equal(onHost('udp://203.0.113.9:9001', '10.0.0.5'), 'udp://10.0.0.5:9001', 'the bus\'s own schemes too');
    assert.equal(onHost('http://user:pw@203.0.113.9:81/', 'farm.local'), 'http://farm.local:81/', 'credentials in an address go');
    assert.equal(onHost('not an address', '10.0.0.5'), undefined, 'one that does not parse reads as off');
    const far = 'http://evil.example:1';
    const p = pinAddresses({ v: 1, searxngUrl: far, ttsUrl: far, extract: { url: far, key: 'k' }, classify: { url: far }, stt: { url: far, key: 'k' }, embed: { url: far, key: 'k' }, bus: { ws: 'ws://evil.example:1', mqtt: 'mqtt://evil.example:1', osc: 'udp://evil.example:1' } }, '10.0.0.5');
    assert.ok(!JSON.stringify(p).includes('evil.example'), JSON.stringify(p));
    assert.equal(p.extract.key, 'k', 'the rest of a plugin stays');
    const d = new Discovery({ autoScan: false, scanRange: { base: '10.0', third: [0, 0], fourth: [1, 1] } });
    d.merge({ v: 1, id: 'f', name: 'F', proxyPort: 4000, embed: { url: far, key: 'k', contract: 'c' } }, '10.0.0.5', 'scan');
    assert.equal(d.getFarms()[0].embed.url, 'http://10.0.0.5:1', 'through getFarms, the one door main and the renderer read');
  });

  test('TRUST-2 + TRUST-3: a packet that crossed the network cannot name a host, or swap a farm it does not come from', () => {
    const d = new Discovery({ autoScan: false, scanRange: { base: '10.0', third: [0, 0], fourth: [1, 1] } });
    const claim = { v: 1, id: 'real', name: 'Real', proxyPort: 4000, endpoint: 'http://203.0.113.9:4000' };
    assert.equal(d.beaconHost(claim, '10.0.0.66'), '10.0.0.66', 'filed under where it came from, not where it says');
    assert.equal(d.beaconHost(claim, '127.0.0.1'), '203.0.113.9', 'from this computer the advertised host stands (the Docker-bridge flap)');
    d.merge({ v: 1, id: 'real', name: 'Real', proxyPort: 4000, healthy: true, ts: 1 }, '10.0.0.5', 'beacon');
    d.merge({ v: 1, id: 'real', name: 'Real', proxyPort: 9, healthy: false, requiresKey: true, ts: 2 }, '10.0.0.66', 'beacon');
    const f = d.getFarms()[0];
    assert.deepEqual([f._host, f.healthy, f.proxyPort, f.requiresKey, f.ts], ['10.0.0.5', true, 4000, undefined, 1], 'the farm in use stays as it was');
  });

  test('TRUST-4: a farm password stays at the address it was typed for', () => {
    const keys = { f: 'pw' };
    assert.deepEqual(FS.storedFarmKey(keys, { f: '10.0.0.5' }, { id: 'f', _host: '10.0.0.5' }), { key: 'pw', bind: false, moved: false });
    assert.deepEqual(FS.storedFarmKey(keys, { f: '10.0.0.5' }, { id: 'f', _host: '10.0.0.66' }), { key: null, bind: false, moved: true }, 'another address gets nothing, and the card says why');
    assert.deepEqual(FS.storedFarmKey(keys, {}, { id: 'f', _host: '10.0.0.5' }), { key: 'pw', bind: true, moved: false }, 'saved before the rule: the first address that uses it keeps it, so an update asks nobody');
    assert.deepEqual(FS.storedFarmKey({}, {}, { id: 'f', _host: '10.0.0.5' }), { key: null, bind: false, moved: false });
    const typed = handlerSrc('set-farm-key');
    assert.ok(typed.includes('farmKeyHosts: { ...(s.farmKeyHosts || {}), [f.id]: f._host }'), 'a typed password records its address');
    assert.ok(fs.readFileSync(path.join(SHELL, 'renderer', 'app.js'), 'utf8').includes('needsKey && f._keyMoved'), 'and the card asks again, saying why');
  });

  test('TRUST-6: a farm this client trusts comes before a stranger, whatever the stranger says', () => {
    const mine = farm({ id: 'mine', capacity: { slots: 2, clients: 2 } });
    const stranger = farm({ id: 'stranger', coordinator: true, capacity: { slots: 99, clients: 0 } });
    const known = (f) => f.id === 'mine';
    const base = { selectedFarmId: null, activeFarmId: null, currentEndpoint: null, usable: () => true, rng: () => 0, known };
    assert.equal(FS.chooseActive([stranger, mine], base).id, 'mine', 'free and a coordinator, by its own words only');
    assert.equal(FS.chooseActive([stranger], base).id, 'stranger', 'nothing else is up: better than no farm');
    assert.equal(FS.chooseActive([stranger, mine], { ...base, activeFarmId: 'stranger' }).id, 'mine', 'a failover goes back once a trusted farm is good');
    assert.equal(FS.chooseActive([stranger, mine], { ...base, selectedFarmId: 'stranger' }).id, 'stranger', 'a person\'s pin always wins');
    assert.equal(FS.chooseActive([stranger, mine], { ...base, known: undefined }).id, 'stranger', 'no list: as before');
  });

  test('TRUST-7 + TRUST-8 + SEC-2: a snapshot is checked, its fields escaped, and neither page leaves its origin', () => {
    const { validSnapshot } = require(path.join(BUILD, 'discovery.js'));
    const ok = { v: 1, id: 'f', name: 'F', proxyPort: 4000, httpPort: 41997, models: [{ id: 'm' }] };
    assert.ok(validSnapshot(ok));
    assert.ok(validSnapshot({ v: 1, name: 'F', proxyPort: 4000 }), 'the id and the models stay optional here');
    for (const bad of [null, 'x', { ...ok, v: undefined }, { ...ok, name: 7 }, { ...ok, name: 'n'.repeat(201) }, { ...ok, id: {} }, { ...ok, proxyPort: '1" onmouseover="x' }, { ...ok, proxyPort: 70000 }, { ...ok, httpPort: 'x' }, { ...ok, models: [1] }, { ...ok, models: 'x' }]) {
      assert.equal(validSnapshot(bad), false, JSON.stringify(bad));
    }
    const app = fs.readFileSync(path.join(SHELL, 'renderer', 'app.js'), 'utf8');
    for (const f of ['esc(f.busy.percent)', 'esc(f.host.vramGb)', 'esc(f.httpPort)', 'esc(f.proxyPort)']) assert.ok(app.includes(f), f);
    for (const fn of ['unseedWebSearch()', 'seedDateLine()', 'seedBlenderToolServer(on = true)', 'selectAppsDoor(on)']) {
      assert.ok(app.includes('async function ' + fn + " {\n  if (!onOwui()) return 'na';"), fn + ': no write with the token off Open WebUI\'s page');
    }
    assert.ok(app.includes('async function unseedBlenderToolServer() { return seedBlenderToolServer(false); }'), 'unseed goes through the same guard');
    assert.ok(app.includes('async function ensureAuthenticated() {\n  if (!onOwui()) return;'));
    const src = indexSrc();
    assert.ok(src.includes("if (!frameAllowed(String(e.url || ''), e.isMainFrame, INDEX_URL, runnerUrl(), serves)) e.preventDefault();"), 'the window stays on the app\'s own page (pageWindow.ts frameAllowed: its main frame only on INDEX_URL)');
    assert.ok(src.includes("wc.on('will-navigate', (e) => {\n        if (sameOrigin(e.url, sidecar.getState().url)) return;\n        e.preventDefault();"), 'the webview stays on Open WebUI');
  });

  test('SHM-2: a farm restarting its proxy (502-504) keeps a stored password, and a typed one is asked again, not refused', () => {
    for (const s of [200, 204]) assert.equal(FS.passwordVerdict(s), 'accepted', String(s));
    for (const s of [400, 401, 403, 500]) assert.equal(FS.passwordVerdict(s), 'refused', `${s}: what LiteLLM answers a wrong key`);
    for (const s of [502, 503, 504]) assert.equal(FS.passwordVerdict(s), 'unknown', `${s}: the seat gate while LiteLLM restarts`);
    const src = indexSrc();
    const verify = src.slice(src.indexOf('function verifyStoredFarmKey'), src.indexOf('const pluginKeyCache'));
    assert.ok(verify.includes("if (passwordVerdict(res.status) !== 'refused') return;"), 'only a refusal forgets the password');
    const typed = handlerSrc('set-farm-key');
    assert.ok(typed.includes("if (verdict === 'unknown') return { ok: false, error: 'The farm is restarting: try the password again in a few seconds.' };"));
    assert.ok(typed.includes("if (verdict === 'refused') return { ok: false, error: 'That password was not accepted.' };"));
    assert.ok(typed.indexOf("verdict === 'unknown'") < typed.indexOf('updateSettings('), 'nothing is stored before the farm said yes');
  });

  test('SHM-3 + SHM-11: "Move my data" never writes into a folder that holds anything, and the coding agent ends before its projects move', () => {
    const root = tempDir('move-full');
    const mine = path.join(root, 'mine');
    const theirs = path.join(root, 'theirs');
    write(path.join(mine, 'webui.db'), 'my chats');
    write(path.join(theirs, 'webui.db'), 'their chats');
    write(path.join(theirs, 'lol-embedding.json'), '{"contract":"x"}');
    assert.deepEqual(DM.moveDataDir(mine, theirs, { exclude: ['lol-client'] }), { ok: false, error: DM.NOT_EMPTY });
    assert.equal(fs.readFileSync(path.join(theirs, 'webui.db'), 'utf8'), 'their chats', 'its chats are untouched');
    assert.deepEqual(fs.readdirSync(theirs).sort(), ['lol-embedding.json', 'webui.db'], 'nothing added');
    assert.equal(fs.readFileSync(path.join(mine, 'webui.db'), 'utf8'), 'my chats', 'and ours are still where they were');
    const made = path.join(root, 'made-in-the-dialog');
    fs.mkdirSync(made);
    assert.deepEqual(DM.moveDataDir(mine, made, { exclude: ['lol-client'] }), { ok: true }, 'an empty folder takes it');
    assert.equal(fs.readFileSync(path.join(made, 'webui.db'), 'utf8'), 'my chats');
    const shown = path.join(root, 'shown-by-finder');
    write(path.join(shown, '.DS_Store'), 'x');
    write(path.join(shown, 'desktop.ini'), 'x');
    assert.equal(DM.dirHasData(shown), false, 'the files an OS drops into a folder it showed are not data');
    write(path.join(shown, 'notes.txt'), 'x');
    assert.equal(DM.dirHasData(shown), true, 'one real file is');
    const h = handlerSrc('set-data-dir');
    assert.ok(h.includes("if (mode === 'move' && dirHasData(newDir)) return { ok: false, error: NOT_EMPTY };"));
    assert.ok(h.indexOf('dirHasData(newDir)') < h.indexOf('sidecar.stop('), 'refused before Open WebUI stops: it costs nothing');
    const dispose = h.indexOf('await studioApi?.dispose();');
    assert.ok(dispose > 0 && dispose < h.indexOf('moveDataDir('), 'the agent and its servers stop before LOL Studio Projects is copied and deleted');
    const app = fs.readFileSync(path.join(SHELL, 'renderer', 'app.js'), 'utf8');
    const click = app.slice(app.indexOf("prefs.changeFolder.addEventListener('click'"), app.indexOf("prefs.moveYes.addEventListener('click'"));
    const [a, b] = [click.indexOf('if (res.hasData) {'), click.indexOf('} else if (res.oldHasData) {')];
    assert.ok(a > 0 && b > a, 'a folder that is not empty is asked about first');
    const full = click.slice(a, b);
    assert.ok(full.includes("prefs.moveYes.classList.add('hidden');"), 'the panel offers no move into a folder that is not empty');
    assert.ok(full.includes('is not empty'), 'and says why');
  });

  test('SHM-9: the settings are written beside the file, flushed, then renamed over it', () => {
    const file = path.join(USER_DATA, 'shell-settings.json');
    STORE.updateSettings({ theme: 'dark' });
    assert.equal(JSON.parse(fs.readFileSync(file, 'utf8')).theme, 'dark');
    assert.equal(fs.existsSync(`${file}.tmp`), false, 'no temp file is left');
    STORE.updateSettings({ theme: 'system' });
    const src = fs.readFileSync(path.join(SRC, 'store.ts'), 'utf8');
    const save = src.slice(src.indexOf('export function saveSettings'));
    assert.ok(save.indexOf('fs.fsyncSync(fd)') > 0 && save.indexOf('fs.fsyncSync(fd)') < save.indexOf('fs.renameSync(tmp, file)'),
      'flushed before the rename: a power cut leaves the old file or the new one, never half of one');
  });

  test('SHM-14: an update installs at quit only while "Install app updates automatically" is on, a manual check included', async () => {
    const resolved = require.resolve('electron-updater', { paths: [BUILD] });
    const saved = require.cache[resolved];
    const fake = { autoDownload: false, autoInstallOnAppQuit: null, on() { return this; }, checkForUpdates: async () => ({ updateInfo: { version: '0.0.0-test' } }) };
    require.cache[resolved] = /** @type {any} */ ({ id: resolved, filename: resolved, loaded: true, exports: { autoUpdater: fake } });
    fakeApp.isPackaged = true;
    try {
      STORE.updateSettings({ autoUpdate: false });
      const UP = require(path.join(BUILD, 'updater.js'));
      const r = await UP.checkForAppUpdate();
      assert.equal(r.available, false, 'the fake answers this very version');
      assert.equal(fake.autoDownload, true, 'a manual check still downloads');
      assert.equal(fake.autoInstallOnAppQuit, false, 'but with the box off the update waits for Restart & install');
      UP.setAutoInstall(true);
      assert.equal(fake.autoInstallOnAppQuit, true, 'the box turned on');
      UP.setAutoInstall(false);
      assert.equal(fake.autoInstallOnAppQuit, false, 'and off again, in the same session');
      assert.ok(handlerSrc('set-auto-update').includes('setAutoInstall(v);'), 'Preferences tells the updater');
    } finally {
      fakeApp.isPackaged = false;
      if (saved) require.cache[resolved] = saved; else delete require.cache[resolved];
      STORE.updateSettings({ autoUpdate: true });
    }
  });

  test('TST-3: the env behind the privacy and env-is-authoritative rules', () => {
    const rules = {
      WEBUI_AUTH: 'false', ENABLE_PERSISTENT_CONFIG: 'false', ENABLE_VERSION_UPDATE_CHECK: 'false', ENABLE_OLLAMA_API: 'false',
      ANONYMIZED_TELEMETRY: 'false', DO_NOT_TRACK: 'true', SCARF_NO_ANALYTICS: 'true',
    };
    const none = CB.buildSidecarEnv({ endpoint: null, dataDir: tempDir('inv') });
    for (const [k, v] of Object.entries(rules)) assert.equal(none[k], v, k);
    assert.equal(none.ENABLE_OPENAI_API, 'false', 'no farm: never api.openai.com, Open WebUI\'s default');
    assert.equal(none.OPENAI_API_BASE_URL, undefined);
    const farmEnv = CB.buildSidecarEnv({ endpoint: 'http://10.0.0.5:4000/v1', dataDir: tempDir('inv2') });
    for (const [k, v] of Object.entries(rules)) assert.equal(farmEnv[k], v, `${k} with a farm`);
    assert.equal(farmEnv.ENABLE_OPENAI_API, 'true');
    assert.equal(farmEnv.OPENAI_API_BASE_URL, 'http://10.0.0.5:4000/v1');
    for (const env of [none, farmEnv]) assert.equal(env.WEBUI_NAME, undefined, 'Open WebUI keeps its own name (invariant #2)');
  });

  test('VIBE_ANNOTATE: a renderer pictures only a real rectangle of its own content, scaled by its zoom; main pictures only the asking renderer', () => {
    const { captureRect } = require(path.join(BUILD, 'capture.js'));
    const content = { width: 1200, height: 800 };
    assert.deepEqual(captureRect({ x: 600.4, y: 100, width: 400, height: 300.6 }, 1, content), { x: 600, y: 100, width: 400, height: 301 });
    assert.deepEqual(captureRect({ x: 300, y: 50, width: 200, height: 100 }, 1.25, content), { x: 375, y: 63, width: 250, height: 125 }, 'a zoomed page: CSS pixels times the zoom');
    assert.deepEqual(captureRect({ x: 1000, y: 700, width: 500, height: 500 }, 1, content), { x: 1000, y: 700, width: 200, height: 100 }, 'cut to the content');
    assert.deepEqual(captureRect({ x: -50, y: 0, width: 100, height: 100 }, 1, content), { x: 0, y: 0, width: 50, height: 100 });
    for (const bad of [null, 'x', {}, { x: 0, y: 0, width: '10', height: 10 }, { x: 0, y: 0, width: Infinity, height: 10 }, { x: 0, y: 0, width: 4, height: 100 }, { x: 5000, y: 0, width: 100, height: 100 }]) {
      assert.equal(captureRect(bad, 1, content), null, JSON.stringify(bad));
    }
    // index.ts: the handler pictures e.sender (the asking renderer), never a window it names.
    const src = indexSrc();
    const at = src.indexOf("ipcMain.handle('lol:studio:capture'");
    assert.ok(at > 0 && /return captureSelf\(e\.sender, rect, \{ width, height \}\);/.test(src.slice(at, at + 500)), 'the sender, and only it');
    assert.ok(fs.readFileSync(path.join(SHELL, 'test', 'chat-harness', 'main.cjs'), 'utf8').includes("require(path.join(__dirname, '..', '..', 'build', 'main', 'capture.js'))"), 'the harness runs the same module');
  });

  test('the Blender install hint sends a person to Blender Lab\'s page: Get Extensions does not list the MCP extension (2026-11-30)', () => {
    const html = fs.readFileSync(path.join(SHELL, 'renderer', 'index.html'), 'utf8');
    const app = fs.readFileSync(path.join(SHELL, 'renderer', 'app.js'), 'utf8');
    const hint = html.slice(html.indexOf('You only need to set up <strong>Blender</strong>'));
    assert.ok(hint.length > 0 && hint.slice(0, 600).includes('blender.org/lab/mcp-server'), 'the Preferences hint names the page');
    assert.ok(/drag its install button into Blender <strong>twice<\/strong>/.test(hint.slice(0, 600)), 'and its two drags');
    assert.ok(!/Get Extensions<\/em>, search/.test(html) && !app.includes('Get Extensions ▸ MCP'), 'never the route that finds nothing');
    assert.ok(app.includes('Blender’s own MCP extension (from blender.org/lab/mcp-server)'), 'Test connection says where it comes from');
  });

  test('each editor\'s Preferences hint names its picture in the sentence that says what goes to the farm (privacy.md; review 2026-12-24 L11)', () => {
    const html = fs.readFileSync(path.join(SHELL, 'renderer', 'index.html'), 'utf8');
    const SENT = "goes to the farm's model with your request, and is kept only with the chat on this computer.";
    for (const [editor, anchor, picture] of [
      ['Blender', 'You only need to set up <strong>Blender</strong>', /a screenshot of your Blender window/],
      ['the Unreal Editor', 'the level open in the <strong>Unreal Editor on this computer</strong>', /\(and a screenshot\)/],
      ['Twinmotion', 'the scene of <strong>Twinmotion running on this computer</strong>', /\(and a picture of its view, when the assistant asks for one\)/],
    ]) {
      const at = html.indexOf(anchor);
      assert.ok(at > 0, `${editor}'s hint is in Preferences`);
      const said = html.slice(at, html.indexOf('</p>', at)).split(/(?<=\.)\s+/).filter((s) => s.includes(SENT));
      assert.equal(said.length, 1, `${editor}'s hint says once what goes to the farm's model`);
      assert.match(said[0], picture, `${editor}: the picture is named in that sentence, as privacy.md says`);
    }
  });

  test('TST-15: the Blender tools listen on this computer only, with blender-mcp\'s telemetry off', () => {
    const src = fs.readFileSync(path.join(SRC, 'mcpoSupervisor.ts'), 'utf8');
    assert.ok(src.includes("const HOST = '127.0.0.1';"), 'mcpo defaults to 0.0.0.0, and execute_blender_code runs any code');
    assert.ok(src.includes("const args = ['--host', HOST, '--port', String(this.port)"), 'mcpo is told so');
    assert.ok(src.includes("DISABLE_TELEMETRY: 'true', BLENDER_MCP_DISABLE_TELEMETRY: 'true', MCP_DISABLE_TELEMETRY: 'true',"), 'all three names blender-mcp reads');
    const at = src.indexOf("const child = spawn(venvBin('mcpo'), args, {");
    assert.ok(at > 0 && /^[^{]*\{\s*windowsHide: true, detached: !IS_WIN, env, stdio/.test(src.slice(at)), 'and started with those args and that env');
  });

  // BLENDER_LAB_MCP_PLAN (the owner, 2026-11-27: "use the 'official' blender lab MCP"; the wheel, 16:04).
  test('BLENDER_LAB_MCP: Lab\'s server finds the extension by its own variables, never a background Blender, and mcpo hides those tools', () => {
    const SUP = require(path.join(BUILD, 'mcpoSupervisor.js'));
    const tools = tempDir('mcptools');
    const env = SUP.helperEnv(9877, tools, { PATH: 'C:\\Program Files\\Blender Foundation\\Blender 5.1', BLENDER_PORT: '1' });
    assert.deepEqual([env.BLENDER_MCP_HOST, env.BLENDER_MCP_PORT], ['127.0.0.1', '9877'], 'the names Lab\'s connection.py reads');
    assert.equal(env.BLENDER_PORT, '1', 'the community helper\'s name is no longer set by us (here only the caller\'s own)');
    assert.ok(env.BLENDER_PATH && env.BLENDER_PATH.startsWith(tools), `BLENDER_PATH is ours: ${env.BLENDER_PATH}`);
    assert.equal(fs.existsSync(env.BLENDER_PATH), false, 'and never exists, even with a blender on the PATH: Lab\'s helper then raises its own error');
    const cfg = SUP.helperConfig('C:\\venv\\Scripts\\blender-mcp.exe');
    assert.deepEqual(Object.keys(cfg.mcpServers), ['blender'], 'mcpo mounts it at /blender');
    const hidden = cfg.mcpServers.blender.disabledTools;
    assert.equal(hidden.filter((n) => n.endsWith('_for_cli')).length, 6, 'the six tools that run a background Blender (dbbf836)');
    assert.equal(hidden.length, 6, 'only those');
    // The owner's yes (2026-11-27 16:04), once checked on a real Open WebUI 0.13.3 (2026-11-28): the picture reaches the
    // farm as an image part, and privacy.md says so.
    assert.ok(!hidden.includes('get_screenshot_of_area_as_image') && !hidden.includes('get_screenshot_of_window_as_image'), 'the screenshot tools are on');
    assert.ok(!hidden.includes('execute_blender_code') && !hidden.includes('get_screenshot_of_window_as_json'), 'the rest stay');
    const privacy = fs.readFileSync(path.join(SHELL, '..', 'docs', 'context', 'privacy.md'), 'utf8');
    assert.ok(/a screenshot of the person's own Blender window/.test(privacy), 'and the privacy boundary has their line');
    // mcpo 0.0.21 (night n° 24): no FastAPI pin beside it any more (0.0.20's ssl_certfile is gone); it ran on FastAPI 0.165.0.
    assert.equal(SUP.MCPO_PIN, 'mcpo==0.0.21', 'mcpo pinned');
    assert.equal(SUP.FASTAPI_PIN, undefined, 'and FastAPI from PyPI, like its other dependencies');
  });

  test('BLENDER_LAB_MCP: the shipped wheel is the one built from Lab\'s dbbf836, unpacked from app.asar for pip', () => {
    const SUP = require(path.join(BUILD, 'mcpoSupervisor.js'));
    const PATHS = require(path.join(BUILD, 'paths.js'));
    const wheel = path.join(SHELL, 'assets', 'blender-mcp', SUP.LAB_WHEEL);
    const crypto = require('node:crypto');
    assert.equal(crypto.createHash('sha256').update(fs.readFileSync(wheel)).digest('hex'), SUP.LAB_WHEEL_SHA256, 'the file the code checks before installing');
    for (const f of ['LICENSE', 'SOURCE.md']) assert.ok(fs.existsSync(path.join(SHELL, 'assets', 'blender-mcp', f)), `its ${f} beside it (GPL-3.0-or-later)`);
    assert.ok(/GNU GENERAL PUBLIC LICENSE\s+Version 3/.test(fs.readFileSync(path.join(SHELL, 'assets', 'blender-mcp', 'LICENSE'), 'utf8')));
    const packed = 'C:\\Users\\a\\AppData\\Local\\Programs\\LlmOnLan\\resources\\app.asar\\assets\\blender-mcp\\w.whl';
    assert.equal(PATHS.unpackedPath(packed), 'C:\\Users\\a\\AppData\\Local\\Programs\\LlmOnLan\\resources\\app.asar.unpacked\\assets\\blender-mcp\\w.whl', 'pip reads the unpacked copy');
    assert.equal(PATHS.unpackedPath('/opt/LlmOnLan/resources/app.asar/assets/x'), '/opt/LlmOnLan/resources/app.asar.unpacked/assets/x');
    assert.equal(PATHS.unpackedPath(wheel), wheel, 'in development nothing changes');
    assert.equal(PATHS.blenderWheelPath(SUP.LAB_WHEEL), wheel, 'and the app finds the file it ships');
    const yml = fs.readFileSync(path.join(SHELL, 'electron-builder.yml'), 'utf8');
    assert.ok(/asarUnpack:\s*\n\s*- assets\/blender-mcp\/\*\*/.test(yml), 'electron-builder unpacks it');
  });

  test('BLENDER_LAB_MCP: Test connection names what answers on the port: Lab\'s extension, the community add-on, something else, nothing', async () => {
    const { probeBlender } = require(path.join(BUILD, 'util.js'));
    const net = require('node:net');
    /** A stand-in on a free loopback port; `onData(sock, all)` answers as it likes. */
    const standIn = (onData) => new Promise((resolve) => {
      const srv = net.createServer((sock) => { let all = ''; sock.on('data', (d) => { all += d.toString(); onData(sock, all); }); sock.on('error', () => {}); });
      srv.listen(0, '127.0.0.1', () => resolve(srv));
    });
    // Lab's extension: answers once the zero byte arrives, JSON then a zero byte (mcp_to_blender_server.py).
    const lab = await standIn((sock, all) => { if (all.includes('\0')) sock.write(JSON.stringify({ status: 'ok', result: null }) + '\0'); });
    // The community add-on: answers as soon as a whole JSON object arrives, with no zero byte.
    const community = await standIn((sock, all) => { try { JSON.parse(all); sock.write(JSON.stringify({ status: 'error', message: 'Unknown command type: execute' })); } catch { /* wait */ } });
    const silent = await standIn(() => {});
    const closed = await standIn(() => {});
    const closedPort = closed.address().port;
    await new Promise((r) => closed.close(r));
    try {
      assert.equal(await probeBlender('127.0.0.1', lab.address().port, 1500), 'lab');
      assert.equal(await probeBlender('127.0.0.1', community.address().port, 1500), 'community', 'the add-on A31 met: no longer a ✓');
      assert.equal(await probeBlender('127.0.0.1', silent.address().port, 900), 'other', 'listens, says nothing either one says');
      assert.equal(await probeBlender('127.0.0.1', closedPort, 900), 'none');
    } finally { for (const s of [lab, community, silent]) s.close(); }
  });

  // Night n° 19 (04:50): a second start() during the first install (the port field's change, the switch off and on)
  // went through the install again: the marker not written yet, it removed the venv the first pip was writing into.
  test('BLENDER_LAB_MCP: a second install during the first waits for it, and never removes the venv under its pip', async () => {
    const SUP = require(path.join(BUILD, 'mcpoSupervisor.js'));
    const cp = require('node:child_process');
    const { EventEmitter } = require('node:events');
    const tools = path.join(USER_DATA, 'mcp-tools');
    const venv = path.join(tools, SUP.VENV_NAME);
    const binIn = (/** @type {string} */ dir, /** @type {string} */ n) => (process.platform === 'win32' ? path.join(dir, 'Scripts', `${n}.exe`) : path.join(dir, 'bin', n));
    const bin = (/** @type {string} */ n) => binIn(venv, n);
    const touch = (/** @type {string} */ f) => { fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, ''); };
    // The community helper's venv, as v0.2.21 left it: every script there, another marker.
    for (const n of ['python', 'mcpo', 'blender-mcp']) touch(binIn(path.join(tools, 'venv'), n));
    fs.writeFileSync(path.join(tools, '.installed'), 'mcpo,blender-mcp');
    const base = path.join(tempDir('basepy'), 'python.exe');
    touch(base);
    /** @type {string[]} */
    const calls = [];
    let vanished = 0;
    let pipN = 0;
    /** @type {() => void} */ let release = () => {};
    const gate = new Promise((r) => { release = () => r(undefined); });
    /** @type {() => void} */ let began = () => {};
    const pipBegan = new Promise((r) => { began = () => r(undefined); });
    const realSpawn = cp.spawn;
    // Stand-ins for `python -m venv` and pip: the install's own pip waits at the gate, and fails if its venv went.
    cp.spawn = (/** @type {string} */ _cmd, /** @type {string[]} */ args) => {
      const p = Object.assign(new EventEmitter(), { stdout: new EventEmitter(), stderr: new EventEmitter() });
      const exit = (/** @type {number} */ code) => setImmediate(() => p.emit('exit', code));
      const a = args.join(' ');
      calls.push(a);
      if (a.includes('-m venv')) { touch(bin('python')); exit(0); }
      else if (a.includes('--upgrade pip')) exit(0);
      else if (a.includes(SUP.MCPO_PIN)) {
        const mine = path.join(venv, `pip-${++pipN}`);
        touch(mine);
        began();
        gate.then(() => {
          if (!fs.existsSync(mine)) { vanished++; exit(1); return; }
          touch(bin('mcpo')); touch(bin('blender-mcp')); exit(0);
        });
      } else exit(1);
      return p;
    };
    try {
      await withEnv({ LOL_MCP_PYTHON: base }, async () => {
        const sup = new SUP.McpoSupervisor();
        const first = sup.ensureInstalled();
        await pipBegan;
        const second = sup.ensureInstalled();   // what start() does again when the port changes now
        await new Promise((r) => setTimeout(r, 50));
        release();
        assert.deepEqual(await Promise.all([first, second]), [null, null], 'both end well');
      });
      assert.equal(vanished, 0, 'no pip had its venv removed under it');
      assert.equal(calls.filter((a) => a.includes('-m venv')).length, 1, `one venv made: ${JSON.stringify(calls)}`);
      assert.equal(calls.filter((a) => a.includes(SUP.MCPO_PIN)).length, 1, 'one install');
      assert.match(fs.readFileSync(path.join(tools, '.installed'), 'utf8'), /blender-mcp-lab@dbbf836/, 'the new marker');
      assert.equal(fs.existsSync(path.join(tools, 'venv')), false, 'the community helper\'s venv, which nothing ran from, is gone');
    } finally {
      cp.spawn = realSpawn;
      fs.rmSync(tools, { recursive: true, force: true });
    }
  });

  // Night n° 19 (05:03): an installer run over a running client stops the app, not its helper (NSIS stops what runs
  // from the install folder; mcpo runs from userData), and Windows refuses to delete a running .exe: rmSync on that
  // venv failed with EPERM half-way (reproduced in scratch: only python.exe and pythonw.exe were left), and every start
  // after failed the same way while the helper lived. Here the old folder refuses its removal, as there.
  test('BLENDER_LAB_MCP: an old helper still running from the old venv never blocks the install: its folder is kept, the new set gets its own', async () => {
    const SUP = require(path.join(BUILD, 'mcpoSupervisor.js'));
    const cp = require('node:child_process');
    const nodeFs = require('node:fs');
    const { EventEmitter } = require('node:events');
    const tools = path.join(USER_DATA, 'mcp-tools');
    const old = path.join(tools, 'venv');
    const venv = path.join(tools, SUP.VENV_NAME);
    const binIn = (/** @type {string} */ dir, /** @type {string} */ n) => (process.platform === 'win32' ? path.join(dir, 'Scripts', `${n}.exe`) : path.join(dir, 'bin', n));
    const touch = (/** @type {string} */ f) => { fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, ''); };
    for (const n of ['python', 'mcpo', 'blender-mcp']) touch(binIn(old, n));
    fs.writeFileSync(path.join(tools, '.installed'), 'mcpo,blender-mcp');
    const base = path.join(tempDir('basepy2'), 'python.exe');
    touch(base);
    const realSpawn = cp.spawn;
    const realRm = nodeFs.rmSync;
    let refused = 0;
    nodeFs.rmSync = (/** @type {string} */ p, /** @type {any} */ o) => {
      if (path.resolve(String(p)) === path.resolve(old)) { refused++; throw Object.assign(new Error(`EPERM, Permission denied: '${p}'`), { code: 'EPERM' }); }
      return realRm(p, o);
    };
    cp.spawn = (/** @type {string} */ _cmd, /** @type {string[]} */ args) => {
      const p = Object.assign(new EventEmitter(), { stdout: new EventEmitter(), stderr: new EventEmitter() });
      const a = args.join(' ');
      if (a.includes('-m venv')) touch(binIn(venv, 'python'));
      if (a.includes(SUP.MCPO_PIN)) { touch(binIn(venv, 'mcpo')); touch(binIn(venv, 'blender-mcp')); }
      setImmediate(() => p.emit('exit', 0));
      return p;
    };
    try {
      await withEnv({ LOL_MCP_PYTHON: base }, async () => {
        const sup = new SUP.McpoSupervisor();
        assert.equal(await sup.ensureInstalled(), null, 'installed, though the old folder cannot go');
      });
      assert.ok(refused >= 1, 'the old folder was tried');
      assert.ok(fs.existsSync(binIn(old, 'mcpo')), 'and kept: the running helper is left alone');
      assert.ok(fs.existsSync(binIn(venv, 'mcpo')) && fs.existsSync(binIn(venv, 'blender-mcp')), 'the new set in its own folder');
      assert.match(fs.readFileSync(path.join(tools, '.installed'), 'utf8'), /blender-mcp-lab@dbbf836/);
      assert.match(SUP.VENV_NAME, /^venv-[0-9a-f]{8}$/, 'named after the set, so the next pin gets another folder');
    } finally {
      cp.spawn = realSpawn;
      nodeFs.rmSync = realRm;
      fs.rmSync(tools, { recursive: true, force: true });
    }
  });

  // 2026-11-14 (owner: Open WebUI 0.13.3 before the class): 0.13 stopped putting an attached document into the
  // conversation and drops a person's own tool servers (Blender's) unless Direct Integrations is on. Both by env.
  test('OWUI 0.13: attached documents still go into the conversation, and the Blender tool server still reaches chats', () => {
    const env = CB.buildSidecarEnv({ endpoint: 'http://10.0.0.5:4000/v1', dataDir: tempDir('owui013') });
    assert.equal(JSON.parse(env.DEFAULT_MODEL_METADATA).capabilities.file_context, true, '"Preload files" on for every model');
    assert.equal(JSON.parse(env.DEFAULT_MODEL_METADATA).capabilities.vision, true, 'vision kept');
    assert.equal(env.ENABLE_DIRECT_INTEGRATIONS, 'true');
  });

  // Review 2026-12-21 M3: Open WebUI was started with the person's whole environment under the client's own variables.
  // Measured on the released 0.14.0 sidecar: DATABASE_URL moved the database out of the data folder, the plural
  // OPENAI_API_BASE_URLS/KEYS sent the model list to another server, PYTHONHOME stopped the start, and PYTHONPATH or a
  // person's `pip install --user` packages were imported in place of the bundle's.
  // A stand-in Open WebUI that exits at once: plain Node (`node serve --host …`, no such file). On Electron's Node (the
  // suite's own runner) `process.execPath` is Electron, which runs as Node only with ELECTRON_RUN_AS_NODE, and the
  // sidecar's environment no longer passes it (SIDECAR_ENV_PLAN): the `node` on PATH then.
  const PLAIN_NODE = process.versions.electron ? 'node' : process.execPath;

  test('the sidecar\'s environment: only the variables a program needs, by name (SIDECAR_ENV_PLAN), nothing else of the person\'s', () => {
    const { inheritedEnv } = require(path.join(BUILD, 'sidecar.js'));
    const mine = { Path: 'C:\\Windows', SystemRoot: 'C:\\Windows', HF_HOME: 'D:\\hf', HTTPS_PROXY: 'http://proxy:3128', https_proxy: 'http://p2', OPENAI_API_KEY: 'sk-mine',
      PYTHONHOME: 'C:\\Python39', pythonpath: 'C:\\mine', PythonStartup: 'x.py', PYTHONUSERBASE: 'C:\\u', DATABASE_URL: 'postgres://dev', database_url: 'sqlite:///x',
      OPENAI_API_BASE_URLS: 'https://api.example/v1', OPENAI_API_KEYS: 'sk-a;sk-b', STORAGE_PROVIDER: 's3', S3_BUCKET_NAME: 'b', WEBUI_NAME: 'Not Open WebUI',
      UVICORN_WORKERS: '4', ENABLE_SIGNUP: 'true', REDIS_URL: 'redis://x', ELECTRON_RUN_AS_NODE: '1', LOL_FED_PORT: '1', HOME: '/home/x', LANG: 'fr_FR.UTF-8' };
    assert.deepEqual(Object.keys(inheritedEnv(mine, 'win32')).sort(), ['HF_HOME', 'HTTPS_PROXY', 'Path', 'SystemRoot', 'https_proxy'],
      'Windows: the listed names in any case; Open WebUI\'s own, Python\'s, Electron\'s and the client\'s are not passed (the client sets its own)');
    assert.deepEqual(Object.keys(inheritedEnv(mine, 'darwin')).sort(), ['HF_HOME', 'HOME', 'HTTPS_PROXY', 'LANG', 'Path', 'https_proxy'], 'the Mac: HOME and LANG, no Windows names');
    const out = inheritedEnv(mine);
    assert.ok(!('WEBUI_NAME' in out) && !('UVICORN_WORKERS' in out) && !('STORAGE_PROVIDER' in out) && !('DATABASE_URL' in out), 'this platform\'s list too: none of Open WebUI\'s own names');
    assert.deepEqual(mine.PYTHONHOME, 'C:\\Python39', 'the person\'s own environment is not touched');
    // start() lays the client's variables over it, and turns Python's user folder off.
    const src = fs.readFileSync(path.join(SHELL, 'src', 'main', 'sidecar.ts'), 'utf8');
    const env = src.slice(src.indexOf('const env = {'), src.indexOf('this.launchedTools'));
    assert.ok(env.indexOf('...inheritedEnv(process.env)') > 0 && env.indexOf('...inheritedEnv(process.env)') < env.indexOf('...built'), 'the person\'s first, the client\'s over it');
    assert.ok(!/\.\.\.process\.env\b/.test(env), 'never the whole environment');
    assert.ok(/PYTHONNOUSERSITE: '1'/.test(env), 'the bundle\'s own packages only');
    // And Open WebUI runs in the client's own logs folder, never the folder the client was started from: a stray h2.py
    // above that one kept Open WebUI from starting (2026-12-05), and a student's random.py would shadow Python's
    // (night n° 48: only the release check, run before a tag, saw this line go).
    const at = src.indexOf("const cwd = path.join(app.getPath('userData'), 'logs');");
    assert.ok(at > 0, 'its working folder is <userData>/logs');
    assert.ok(/^\s*const child = spawn\(command, fullArgs, \{\s*cwd,/m.test(src.slice(at)), 'and its start uses it');
  });

  test('Open WebUI\'s port: chosen at random once per install and kept (review 2026-12-21 M4), never the fixed 8080', () => {
    const { owuiPortOf, OWUI_PORT_MIN, OWUI_PORT_MAX } = require(path.join(BUILD, 'sidecar.js'));
    assert.equal(owuiPortOf(null, () => 0), OWUI_PORT_MIN, 'none saved: the lowest of the range for the lowest draw');
    assert.equal(owuiPortOf(null, () => 0.999999), OWUI_PORT_MAX - 1, 'and the highest for the highest');
    assert.ok(OWUI_PORT_MIN > 8080 && OWUI_PORT_MAX <= 32768, 'above the fixed ports, below every system\'s temporary ones');
    assert.equal(owuiPortOf(24817, () => 0), 24817, 'a saved port is kept: the page\'s address does not move');
    for (const bad of [8080, 19999, 32000, 24817.5, '24817', -1, undefined]) {
      const p = owuiPortOf(bad, () => 0.5);
      assert.equal(p, OWUI_PORT_MIN + (OWUI_PORT_MAX - OWUI_PORT_MIN) / 2, `${String(bad)}: replaced by a draw`);
    }
    const draws = new Set(Array.from({ length: 50 }, () => owuiPortOf(null)));
    assert.ok(draws.size > 40, 'Math.random by default: two installs rarely share a port');
    // start() asks for the saved port (saved once), and Open WebUI's CORS follows the port it got.
    const src = fs.readFileSync(path.join(SHELL, 'src', 'main', 'sidecar.ts'), 'utf8');
    assert.ok(/const want = owuiPortOf\(saved\);\s*if \(want !== saved\) updateSettings\(\{ owuiPort: want \}\);\s*this\.port = await findFreePort\(want\);/.test(src), 'start() keeps the drawn port in the settings');
    assert.ok(!/findFreePort\(8080\)/.test(src), 'no fixed port left');
    assert.ok(/CORS_ALLOW_ORIGIN: `\$\{url\};http:\/\/localhost:\$\{this\.port\}`/.test(src), 'the CORS rule names the port it got');
  });

  test('Open WebUI\'s port at a restart: the one just let go is waited for, one that stays busy is replaced', async () => {
    const { findFreePort } = require(path.join(BUILD, 'util.js'));
    const net = require('net');
    const holder = net.createServer();
    const port = await new Promise((r) => { holder.listen(0, '127.0.0.1', () => r(holder.address().port)); });
    setTimeout(() => holder.close(), 150);   // Open WebUI, killed, let go of its port a moment after the kill had answered
    assert.equal(await findFreePort(port), port, 'the same port, so the page keeps its address');
    const other = net.createServer();
    await new Promise((r) => { other.listen(port, '127.0.0.1', () => r(null)); });
    try { const got = await findFreePort(port); assert.ok(got > 0 && got !== port, 'another program holds it: any free one'); } finally { other.close(); }
  });

  test('OWUI\'s one-way migration: the chats are copied once before a new Open WebUI version first starts on a folder', () => {
    const { keepDbBeforeEngine } = require(path.join(BUILD, 'sidecar.js'));
    const d = tempDir('keepdb');
    assert.equal(keepDbBeforeEngine(d, '0.13.3'), null, 'an empty folder: nothing to copy');
    assert.equal(fs.readFileSync(path.join(d, 'lol-owui-version'), 'utf8'), '0.13.3', 'but the version is recorded');
    const e = tempDir('keepdb2');
    fs.writeFileSync(path.join(e, 'webui.db'), 'chats of 0.11.4');
    fs.writeFileSync(path.join(e, 'webui.db-wal'), 'the latest writes');
    fs.writeFileSync(path.join(e, 'lol-owui-version'), '0.11.4');
    assert.equal(keepDbBeforeEngine(e, '0.11.4'), null, 'the same version: no copy');
    const kept = keepDbBeforeEngine(e, '0.13.3');
    assert.equal(kept, path.join(e, 'webui.db.before-owui-0.13.3'));
    assert.equal(fs.readFileSync(kept, 'utf8'), 'chats of 0.11.4');
    assert.equal(fs.readFileSync(`${kept}-wal`, 'utf8'), 'the latest writes', 'with its -wal, or the copy misses the latest chats');
    fs.writeFileSync(path.join(e, 'webui.db'), 'migrated by 0.13.3');
    assert.equal(keepDbBeforeEngine(e, '0.13.3'), null, 'once: the next start does not copy over it');
    assert.equal(fs.readFileSync(kept, 'utf8'), 'chats of 0.11.4');
    const f = tempDir('keepdb3');
    fs.writeFileSync(path.join(f, 'webui.db'), 'a folder from before this check');
    assert.ok(keepDbBeforeEngine(f, '0.11.4'), 'no record yet: copied, to be safe');
    assert.equal(keepDbBeforeEngine(f, 'unknown'), null, 'an unknown version never records itself');
  });

  test('OWUI_START_PLAN 3: a first start that never finished leaves no database behind', () => {
    const { setAsideUnfinishedDb, FIRST_START_MARKER } = require(path.join(BUILD, 'sidecar.js'));
    const d = tempDir('unfinished');
    fs.writeFileSync(path.join(d, 'webui.db'), 'half-migrated');
    fs.writeFileSync(path.join(d, 'webui.db-wal'), 'wal');
    fs.writeFileSync(path.join(d, 'webui.db-journal'), 'journal');
    assert.equal(setAsideUnfinishedDb(d, 't1'), null, 'no marker: a database that finished a start is never touched');
    fs.writeFileSync(path.join(d, FIRST_START_MARKER), 'x');
    const aside = setAsideUnfinishedDb(d, 't2');
    assert.equal(aside, path.join(d, 'interrupted-t2'));
    assert.ok(!fs.existsSync(path.join(d, 'webui.db')) && !fs.existsSync(path.join(d, 'webui.db-wal')), 'both moved');
    assert.equal(fs.readFileSync(path.join(aside, 'webui.db-journal'), 'utf8'), 'journal', 'and the journal, or it rolls into the new database');
    assert.equal(fs.readFileSync(path.join(aside, 'webui.db'), 'utf8'), 'half-migrated', 'moved, not deleted');
    assert.equal(setAsideUnfinishedDb(d, 't3'), null, 'nothing left to move');
  });

  test('review 2026-11-19 L2: a first-start marker that cannot be removed does not set a used database aside', async () => {
    const { setAsideUnfinishedDb, FIRST_START_MARKER, READY_RECORD } = require(path.join(BUILD, 'sidecar.js'));
    const util = require(path.join(BUILD, 'util.js'));
    const real = util.waitForHttp;
    const d = tempDir('stuckmarker');
    // A marker that cannot be removed (as under a lock on a synced folder): a folder of that name refuses rmSync.
    fs.mkdirSync(path.join(d, FIRST_START_MARKER));
    const sup = new SidecarSupervisor();
    sup.on('state', () => {});
    util.waitForHttp = async () => true;   // Open WebUI healthy at once (Node stands in for it)
    try {
      await withEnv({ LOL_SIDECAR_CMD: PLAIN_NODE }, () => sup.start({ endpoint: null, dataDir: d }));
    } finally { util.waitForHttp = real; await sup.stop(); }
    assert.ok(fs.existsSync(path.join(d, FIRST_START_MARKER)), 'the marker is still there');
    assert.ok(fs.existsSync(path.join(d, READY_RECORD)), 'Open WebUI said it was ready: recorded');
    fs.writeFileSync(path.join(d, 'webui.db'), 'a session of chats');
    assert.equal(setAsideUnfinishedDb(d, 'next'), null, 'the next start leaves a database Open WebUI opened since');
    assert.equal(fs.readFileSync(path.join(d, 'webui.db'), 'utf8'), 'a session of chats');
    // A first start that really never finished, after an older ready (a deleted database): still set aside.
    const old = (Date.now() - 3600_000) / 1000;
    fs.utimesSync(path.join(d, READY_RECORD), old, old);
    fs.rmSync(path.join(d, FIRST_START_MARKER), { recursive: true, force: true });
    fs.writeFileSync(path.join(d, FIRST_START_MARKER), 'x');
    assert.equal(setAsideUnfinishedDb(d, 'again'), path.join(d, 'interrupted-again'), 'a marker newer than the last ready is a start that never finished');
  });

  // Review 2026-11-29 H1: with no login (WEBUI_AUTH=false) and Open WebUI's default CORS (`*`), a page of any other
  // origin (a project's Preview, a page in the system browser) was answered as Open WebUI's admin. Only Open WebUI's own
  // origin, the one the webview loads, may be answered.
  test('H1: Open WebUI starts answering only its own origin, the address the webview loads, never `*`', async () => {
    const util = require(path.join(BUILD, 'util.js'));
    const cp = require('node:child_process');
    const { EventEmitter } = require('node:events');
    const realWait = util.waitForHttp;
    const realSpawn = cp.spawn;
    /** @type {any} */ let env = null;
    // A stand-in child with no pid: stop() kills nothing real.
    cp.spawn = (/** @type {string} */ _c, /** @type {string[]} */ _a, /** @type {any} */ o) => { env = o.env; return Object.assign(new EventEmitter(), { stdout: new EventEmitter(), stderr: new EventEmitter() }); };
    util.waitForHttp = async () => true;
    const sup = new SidecarSupervisor();
    sup.on('state', () => {});
    try {
      await withEnv({ LOL_SIDECAR_CMD: PLAIN_NODE }, () => sup.start({ endpoint: null, dataDir: tempDir('cors') }));
      const url = sup.getState().url;
      assert.match(String(url), /^http:\/\/127\.0\.0\.1:\d+$/, 'ready at its loopback address');
      const port = new URL(url).port;
      assert.equal(env.CORS_ALLOW_ORIGIN, `${url};http://localhost:${port}`, 'its own origin (and its localhost twin), nothing else');
      assert.ok(!String(env.CORS_ALLOW_ORIGIN).split(';').includes('*'), 'never Open WebUI\'s default *');
    } finally { cp.spawn = realSpawn; util.waitForHttp = realWait; await sup.stop(); }
  });

  // CORS stops a page from reading Open WebUI's answers, not a browser from sending a form or an upload with the cookies
  // it holds, and cookies ignore ports. Open WebUI's `token` cookie lives in the webview's partition; with no cookie,
  // every request a page can send without asking was refused (night n° 21, SESSION_REVIEW_2026-11-29 ▸ sound). So no
  // window, frame or script of ours may load a project page there.
  test('H1, the partition: Open WebUI\'s cookie stays in its own webview; no window, frame or script shares it', () => {
    /** @type {{file: string, line: string}[]} */ const hits = [];
    const walk = (/** @type {string} */ dir) => {
      for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
        const p = path.join(dir, e.name);
        if (e.isDirectory()) { if (e.name !== 'node_modules' && e.name !== 'lib') walk(p); continue; }
        if (!/\.(ts|js|mjs|html)$/.test(e.name)) continue;
        fs.readFileSync(p, 'utf8').split('\n').forEach((line) => {
          if (/persist:owui|partition\s*[:=]|fromPartition|createElement\(\s*['"]webview|webviewTag/.test(line)) hits.push({ file: path.relative(SHELL, p).split(path.sep).join('/'), line: line.trim() });
        });
      }
    };
    walk(path.join(SHELL, 'src'));
    walk(path.join(SHELL, 'renderer'));
    const code = hits.filter((h) => !h.line.startsWith('//') && !h.line.startsWith('*'));
    assert.deepEqual(code.map((h) => h.file + ': ' + h.line).sort(), [
      'renderer/index.html: <webview id="owui" class="hidden" partition="persist:owui" allowpopups></webview>',
      'src/main/index.ts: const ses = session.fromPartition(\'persist:owui\');',
      'src/main/index.ts: webviewTag: true, // the main area embeds OWUI in a <webview>',
      // VIBE_PAGE_ERRORS_PLAN (2026-12-08): the page check runs a project page in a partition of its OWN (asserted below).
      'src/main/pageCheck.ts: const ses = o.electron.session.fromPartition(PARTITION, { cache: false });',
      'src/main/pageCheck.ts: session: { fromPartition(partition: string, options?: { cache: boolean }): Session };',
      // VIBE_RUN_PLAN (2026-12-30): the closed window the agent's programs run in, a partition of its own too.
      'src/main/runProgram.ts: const ses = o.electron.session.fromPartition(PARTITION, { cache: false });',
      'src/main/runProgram.ts: session: { fromPartition(partition: string, options?: { cache: boolean }): Session };',
    ], 'one webview on persist:owui (the main window\'s), its permissions read from main, and no other window or frame given a partition but the page check\'s own and the agent\'s programs\'');
    // Those two windows run a project's code: never in Open WebUI's partition, and in memory only (no cookie kept).
    const own = ['pageCheck.ts', 'runProgram.ts'].map((f) => (/const PARTITION = '([^']+)'/.exec(fs.readFileSync(path.join(SHELL, 'src', 'main', f), 'utf8')) || [])[1]);
    for (const name of own) assert.ok(name && !name.startsWith('persist:'), `named, in memory, not on disk: ${own}`);
    assert.notEqual(own[0], own[1], 'each its own');
  });

  test('a start whose Open WebUI exited for good keeps saying so: the wait running out does not say "not healthy in time"', async () => {
    const util = require(path.join(BUILD, 'util.js'));
    const real = util.waitForHttp;
    const sup = new SidecarSupervisor();
    sup.on('state', () => {});
    sup.crashRestarts = 5;   // the last crash restart: the next exit is the error
    // Node as the "sidecar": `node serve --host …` exits at once (no such file).
    util.waitForHttp = async () => { while (sup.child) await new Promise((r) => setTimeout(r, 20)); return false; };
    try {
      await withEnv({ LOL_SIDECAR_CMD: PLAIN_NODE }, () => sup.start({ endpoint: null, dataDir: tempDir('exitwait') }));
    } finally { util.waitForHttp = real; }
    assert.equal(sup.getState().status, 'error');
    assert.match(sup.getState().message, /keeps exiting/);
  });

  test('OWUI_REPAIR_PLAN: the repair moves the broken database aside and puts back the copy before the update, once', () => {
    const { repairOwuiDb, REPAIRED_RECORD, FIRST_START_MARKER } = require(path.join(BUILD, 'sidecar.js'));
    // A first start broken in a class: no copy, so Open WebUI builds a new database.
    const d = tempDir('repair1');
    fs.mkdirSync(path.join(d, 'lol-client'));
    fs.writeFileSync(path.join(d, 'lol-client', 'vibe.json'), 'LOL Vibe');
    fs.writeFileSync(path.join(d, 'webui.db'), 'half-migrated');
    fs.writeFileSync(path.join(d, 'webui.db-shm'), 'shm');
    fs.writeFileSync(path.join(d, 'webui.db-journal'), 'a hot journal left by the kill');
    let r = repairOwuiDb(d, '0.13.3', 't1');
    assert.ok(!fs.existsSync(path.join(d, 'webui.db-journal')), 'the journal goes with it, or it rolls into the new database');
    assert.deepEqual(r, { moved: path.join(d, 'broken-t1'), restored: null });
    assert.ok(!fs.existsSync(path.join(d, 'webui.db')) && !fs.existsSync(path.join(d, 'webui.db-shm')));
    assert.equal(fs.readFileSync(path.join(d, 'broken-t1', 'webui.db'), 'utf8'), 'half-migrated', 'moved, not deleted');
    assert.equal(fs.readFileSync(path.join(d, 'lol-client', 'vibe.json'), 'utf8'), 'LOL Vibe', 'lol-client untouched');
    // An interrupted upgrade: the copy keepDbBeforeEngine took is put back, with its -wal, and stays beside it.
    const e = tempDir('repair2');
    fs.writeFileSync(path.join(e, 'webui.db'), 'half-migrated by 0.13.3');
    fs.writeFileSync(path.join(e, 'webui.db-wal'), 'its wal');
    fs.writeFileSync(path.join(e, 'webui.db.before-owui-0.13.3'), 'chats of 0.11.4');
    fs.writeFileSync(path.join(e, 'webui.db.before-owui-0.13.3-wal'), 'the latest chats');
    fs.writeFileSync(path.join(e, FIRST_START_MARKER), 'x');
    r = repairOwuiDb(e, '0.13.3', 't2');
    assert.equal(r.restored, 'webui.db.before-owui-0.13.3');
    assert.equal(fs.readFileSync(path.join(e, 'webui.db'), 'utf8'), 'chats of 0.11.4');
    assert.equal(fs.readFileSync(path.join(e, 'webui.db-wal'), 'utf8'), 'the latest chats');
    assert.equal(fs.readFileSync(path.join(e, 'broken-t2', 'webui.db-wal'), 'utf8'), 'its wal', 'the broken wal moved, not mixed with the copy');
    assert.ok(fs.existsSync(path.join(e, 'webui.db.before-owui-0.13.3')), 'the copy stays');
    assert.ok(!fs.existsSync(path.join(e, FIRST_START_MARKER)), 'or the next start would set the copy aside');
    assert.match(fs.readFileSync(path.join(e, REPAIRED_RECORD), 'utf8'), /webui\.db\.before-owui-0\.13\.3/);
    // The copy itself was broken: a second click puts nothing back, so the button cannot loop.
    r = repairOwuiDb(e, '0.13.3', 't3');
    assert.deepEqual(r, { moved: path.join(e, 'broken-t3'), restored: null });
    assert.ok(!fs.existsSync(path.join(e, 'webui.db')));
    assert.equal(repairOwuiDb(e, '0.14.0', 't4').restored, null, 'another version has no copy here');
  });

  test('OWUI_REPAIR_PLAN: only a migration error offers the repair; the next start clears it; refused unless in error', async () => {
    const { MIGRATION_BROKEN } = require(path.join(BUILD, 'sidecar.js'));
    // The line read from the released 0.13.3 sidecar killed at migration 60 (DEVLOG 2026-11-18 02:29), and n° 8's form.
    assert.match('2026-11-18 ERROR [open_webui.env] Error running migrations: (sqlite3.OperationalError) duplicate column name: version_id', MIGRATION_BROKEN);
    assert.match('sqlalchemy.exc.OperationalError: (sqlite3.OperationalError) table chat_file already exists', MIGRATION_BROKEN);
    assert.doesNotMatch('OSError: [Errno 98] address already in use', MIGRATION_BROKEN, 'a port: Retry only');
    const sup = new SidecarSupervisor();
    sup.on('state', () => {});
    sup.dataDir = tempDir('repair3');
    assert.equal(sup.repairDb(), null, 'not in error: refused');
    const child = /** @type {any} */ ({ pid: undefined });
    sup.child = child; sup.booting = true; sup.crashRestarts = 5;
    sup.logChild(Buffer.from('ERROR [open_webui.env] Error running migrations: (sqlite3.OperationalError) duplicate column name: version_id\n'));
    sup.onChildExit(child, 1);
    assert.equal(sup.getState().status, 'error');
    assert.equal(sup.getState().repairable, true);
    sup.child = child; sup.booting = true; sup.migrationBroken = false;
    sup.logChild(Buffer.from('OSError: [Errno 98] address already in use\n'));
    sup.onChildExit(child, 1);
    assert.equal(sup.getState().repairable, undefined, 'another exit code 1: no button');
    // Main refuses too, not only the hidden button (review 2026-11-19 L1): this database is not the broken kind.
    sup.child = null;
    fs.writeFileSync(path.join(sup.dataDir, 'webui.db'), 'a good one');
    assert.equal(sup.repairDb(), null, 'an error that is not the migration failure: refused');
    assert.equal(fs.readFileSync(path.join(sup.dataDir, 'webui.db'), 'utf8'), 'a good one', 'and the database stays');
    fs.rmSync(path.join(sup.dataDir, 'webui.db'));
    sup.migrationBroken = true; sup.onChildExit(sup.child = child, 1);
    sup.child = /** @type {any} */ ({ pid: undefined });
    assert.equal(sup.repairDb(), null, 'an Open WebUI running: refused');
    sup.child = null;
    fs.writeFileSync(path.join(sup.dataDir, 'webui.db'), 'broken');
    // A move the system refuses (a lock on a synced folder): the error comes back, the button stays, nothing moved
    // (review 2026-11-19 L1, the advisor's check of the fix).
    const realRename = fs.renameSync;
    fs.renameSync = () => { throw Object.assign(new Error('EPERM: operation not permitted, rename'), { code: 'EPERM' }); };
    try { assert.throws(() => sup.repairDb(), /EPERM/); } finally { fs.renameSync = realRename; }
    assert.equal(sup.getState().repairable, true, 'a repair that failed leaves the Repair button');
    assert.equal(fs.readFileSync(path.join(sup.dataDir, 'webui.db'), 'utf8'), 'broken', 'and the database where it was');
    assert.match(sup.repairDb(), /repaired.*broken files were moved/);
    assert.equal(sup.crashRestarts, 0, 'the restart gets the usual budget');
    assert.equal(sup.getState().repairable, undefined, 'repaired: the button goes');
    fs.writeFileSync(path.join(sup.dataDir, 'webui.db'), 'the copy put back');
    assert.equal(sup.repairDb(), null, 'a second repair before the restart: refused (it would move the database just put back)');
    assert.equal(fs.readFileSync(path.join(sup.dataDir, 'webui.db'), 'utf8'), 'the copy put back');
    sup.migrationBroken = true; sup.onChildExit(sup.child = child, 1);
    await withEnv({ LOL_SIDECAR_CMD: path.join(tempDir('nocmd3'), 'missing', 'open-webui') }, () => sup.start(sup.launchOpts()));
    assert.equal(sup.getState().repairable, undefined, 'the next start clears it, even one that fails at once');
  });

  test('OWUI_START_PLAN 1: a repoint while Open WebUI starts waits for the start to end; a move back cancels it', async () => {
    const opts = { endpoint: 'http://10.0.0.5:4000/v1', dataDir: tempDir('defer'), apiKey: null, defaultModel: 'a',
      searxngUrl: null, tts: null, extract: null, embed: null, stt: null, contextPerSlot: 65536 };
    const sup = new SidecarSupervisor();
    sup.on('state', () => {});
    await withEnv({ LOL_SIDECAR_CMD: path.join(tempDir('nocmd2'), 'missing', 'open-webui') }, () => sup.start(opts));
    const stops = [], starts = [];
    sup.stop = async () => { stops.push(1); sup.child = null; };
    sup.start = async (/** @type {any} */ o) => { starts.push(o); };
    const child = /** @type {any} */ ({ pid: undefined });
    sup.child = child; sup.booting = true;
    await sup.repoint('http://10.0.0.6:4000/v1', null, 'b', null, null, null, 65536, null, null);
    assert.equal(stops.length, 0, 'no kill while Open WebUI starts');
    assert.equal(sup.deferred.endpoint, 'http://10.0.0.6:4000/v1');
    await sup.repoint(opts.endpoint, null, 'a', null, null, null, 65536, null, null);
    assert.equal(sup.deferred, null, 'back to the farm it is starting on: nothing waits');
    await sup.repoint('http://10.0.0.6:4000/v1', null, 'b', null, null, null, 65536, null, null);
    sup.onChildExit(child, 1);   // the start ends by a crash: the restart takes the waiting farm
    assert.equal(starts.at(-1).endpoint, 'http://10.0.0.6:4000/v1');
    assert.equal(sup.deferred, null);
    sup.child = child; sup.booting = false;
    await sup.repoint('http://10.0.0.7:4000/v1', null, 'c', null, null, null, 65536, null, null);
    assert.equal(stops.length, 1, 'once Open WebUI runs, a repoint restarts it as before');
  });

  test('a farm chosen before Open WebUI ever started starts nothing (it had no data folder: the working folder)', async () => {
    // Seen 2026-12-05 (the release check, a farm clicked 0.4 s after the window): select-farm → connectTo → repoint on a
    // supervisor the boot had not started yet (the first run's download, the wait for a first farm) started Open WebUI
    // with dataDir '' — its markers written in the working folder, DATA_DIR '' resolved there by Open WebUI.
    const sup = new SidecarSupervisor();
    sup.on('state', () => {});
    const stops = [], starts = [];
    sup.stop = async () => { stops.push(1); };
    sup.start = async (/** @type {any} */ o) => { starts.push(o); };
    await sup.repoint('http://10.0.0.6:4000/v1', null, 'b', null, null, null, 65536, null, null);
    assert.equal(starts.length, 0, `a repoint before the first start started Open WebUI with dataDir ${JSON.stringify(starts[0] && starts[0].dataDir)}`);
    assert.equal(stops.length, 0);
    assert.equal(sup.getState().status, 'idle', 'nothing to say before the boot starts it');
  });

  test('OWUI_START_PLAN 4: owui.log keeps a whole start, then only what is not INFO', () => {
    const sup = new SidecarSupervisor();
    const file = path.join(USER_DATA, 'logs', 'owui.log');
    fs.rmSync(file, { force: true });
    sup.booting = true;
    sup.logChild(Buffer.from('INFO  [alembic.runtime.migration] Running upgrade a -> b\n\x1b[32mstarting\x1b[0m\n'));
    sup.booting = false;
    sup.logChild(Buffer.from('INFO:     127.0.0.1:5000 - "POST /api/chat/completions HTTP/1.1" 200\nERROR | open_webui.main - boom\n'));
    // Review n° 30: Open WebUI 0.13.3's loguru colours its lines even into a pipe (the released sidecar's own bytes,
    // 2026-12-08): `\x1b[1mINFO` has no word boundary before INFO, and every request line after the start was kept.
    sup.logChild(Buffer.from('\x1b[32m2026-12-08 03:05:48.929\x1b[0m | \x1b[1mINFO    \x1b[0m | \x1b[36muvicorn.protocols.http.httptools_impl\x1b[0m:\x1b[36msend\x1b[0m:\x1b[36m482\x1b[0m - \x1b[1m127.0.0.1:61758 - "OPTIONS /api/v1/auths/signin HTTP/1.1" 400\x1b[0m\n'));
    const log = fs.readFileSync(file, 'utf8');
    assert.match(log, /Running upgrade a -> b/, 'the start is kept whole');
    assert.match(log, / starting\n/, 'without colour codes');
    assert.doesNotMatch(log, /POST \/api\/chat/, 'no request line once Open WebUI runs');
    assert.doesNotMatch(log, /OPTIONS \/api\/v1\/auths/, '…nor one in the colours Open WebUI really writes');
    assert.match(log, /ERROR \| open_webui\.main - boom/);
  });

  test('VIBE_PAGE_PLAN 2: the page window takes only a page, and only from the window that may send it', () => {
    stubElectron();
    const { validPageTarget, validPageEdits, frameAllowed, PAGE_LIMITS } = require(path.join(BUILD, 'pageWindow.js'));
    const fences = [{ lang: 'html', code: '<p>x</p>' }, { lang: 'js', code: 'nope();' }];
    const good = { threadId: 'mi3abc12', msgId: 'mi3abc13', fences, pageIndex: 0, edits: { 1: 'ok();' } };
    assert.deepEqual(validPageTarget(good), { ...good, edits: { 1: 'ok();' } });
    assert.deepEqual(validPageTarget({ ...good, edits: undefined }).edits, {}, 'no edits is none');
    for (const [why, bad] of [
      ['an id with a quote', { ...good, msgId: 'a"b' }], ['no blocks', { ...good, fences: [] }],
      ['too many blocks', { ...good, fences: Array.from({ length: PAGE_LIMITS.fences + 1 }, () => fences[0]) }],
      ['a block that is not text', { ...good, fences: [{ lang: 'html', code: 7 }] }],
      ['the page outside the blocks', { ...good, pageIndex: 2 }], ['a page index that is not a whole number', { ...good, pageIndex: 0.5 }],
      ['an edit of a block that is not there', { ...good, edits: { 5: 'x' } }], ['an edit under a name', { ...good, edits: { constructor: 'x' } }],
      ['an edit that is not text', { ...good, edits: { 1: {} } }],
      ['too much code', { ...good, fences: [{ lang: 'html', code: 'x'.repeat(PAGE_LIMITS.bytes + 1) }] }],
      ['nothing', null],
    ]) assert.equal(validPageTarget(bad), null, why);
    assert.deepEqual(validPageEdits({ threadId: 't1', msgId: 'm1', edits: null }), { threadId: 't1', msgId: 'm1', edits: null }, 'a reset');
    assert.deepEqual(validPageEdits({ threadId: 't1', msgId: 'm1', edits: { 2: 'x' } }).edits, { 2: 'x' });
    assert.equal(validPageEdits({ threadId: 't1', msgId: 'm1', edits: { a: 'x' } }), null);
    assert.equal(validPageEdits({ threadId: 't1', msgId: '', edits: null }), null);

    // The frame rule both windows use: the page itself in the main frame, the runner (or what the IDE serves) below it.
    const page = 'file:///C:/app/renderer/page-window.html';
    const runner = 'file:///C:/app/renderer/chat/sandbox/runner.html';
    assert.equal(frameAllowed(page, true, page, runner), true);
    assert.equal(frameAllowed(runner, true, page, runner), false, 'the runner is never a main frame');
    assert.equal(frameAllowed('https://example.com/', true, page, runner), false);
    assert.equal(frameAllowed(runner, false, page, runner), true);
    assert.equal(frameAllowed(runner + '?x#y', false, page, runner), true, 'its query and hash do not matter');
    assert.equal(frameAllowed('file:///C:/app/renderer/LOL%20Studio%20Projects/p/sandbox/runner.html', false, page, runner), false, 'a project runner.html is not ours');
    assert.equal(frameAllowed('http://127.0.0.1:5555/', false, page, runner), false, 'no IDE preview in the page window');
    assert.equal(frameAllowed('http://127.0.0.1:5555/', false, page, runner, (u) => u.startsWith('http://127.0.0.1:5555/')), true);
  });

  test('endGuest: the process of the runner frame of that name, and never the page\'s own', () => {
    const { endGuest } = require(path.join(BUILD, 'pageWindow.js'));
    const runner = 'file:///C:/app/renderer/chat/sandbox/runner.html';
    const frame = (name, url, osProcessId) => ({ detached: false, name, url, osProcessId, framesInSubtree: [] });
    const main = frame('', 'file:///C:/app/renderer/index.html', 10);
    main.framesInSubtree = [main, frame('lol-guest-1', runner, 21), frame('lol-guest-2', runner, 22), frame('lol-guest-3', '', 10),
      frame('lol-guest-4', 'http://127.0.0.1:5555/', 24), frame('lol-guest-5', runner, 10), frame('', runner, 26)];
    const killed = [];
    const end = (name) => endGuest(main, name, runner, (pid) => { killed.push(pid); });
    assert.equal(end('lol-guest-2'), 22);
    for (const name of ['lol-guest-9', '', 'lol-guest-3', 'lol-guest-4', 'lol-guest-5']) assert.equal(end(name), 0, name || 'no name');
    assert.deepEqual(killed, [22], 'not a frame that is not there, one still in the page\'s process, or one that is not the runner');
    assert.equal(endGuest(main, 'lol-guest-1', runner, () => { throw new Error('ESRCH'); }), 0, 'it ended by itself in between');
    // A guest whose process has ended stays in the list, and Electron throws on all it is asked but `detached`.
    const dead = { detached: true, get name() { throw new Error('Render frame was disposed before WebFrameMain could be accessed'); } };
    main.framesInSubtree.splice(1, 0, dead);
    assert.equal(end('lol-guest-2'), 22, 'past a dead frame, the one asked for');
    assert.equal(end('lol-guest-9'), 0);
  });

  test('window-end-guest always answers: the page stands still until it does', () => {
    const { answerEndGuest } = require(path.join(BUILD, 'pageWindow.js'));
    const runner = 'file:///C:/app/renderer/chat/sandbox/runner.html';
    const said = [];
    const was = console.error;
    console.error = (...a) => said.push(a);
    try {
      const main = { detached: false, name: '', url: 'file:///C:/app/renderer/index.html', osProcessId: 10, framesInSubtree: [] };
      const errors = [
        { get mainFrame() { throw new Error('the window is gone'); } },
        { mainFrame: { ...main, get framesInSubtree() { throw new Error('Render frame was disposed before WebFrameMain could be accessed'); } } },
        { mainFrame: { ...main, framesInSubtree: [{ detached: false, get name() { throw new Error('disposed'); } }] } },
      ];
      for (const sender of errors) {
        const e = { sender, returnValue: undefined };
        answerEndGuest(e, 'lol-guest-1', () => runner);
        assert.equal(e.returnValue, false);
      }
      const e = { sender: { mainFrame: main }, returnValue: undefined };
      answerEndGuest(e, undefined, () => { throw new Error('no path'); });
      assert.equal(e.returnValue, false);
      assert.equal(said.length, 4, 'and each error is written down');
      answerEndGuest(e, 'lol-guest-1', () => runner);
      assert.equal(e.returnValue, false, 'no such guest');
      assert.equal(said.length, 4);
    } finally { console.error = was; }
    // The app and the harness answer it with the same words, so a scenario drives the app's own.
    const line = "ipcMain.on('window-end-guest', (e, name) => answerEndGuest(e, name, runnerUrl));";
    assert.ok(indexSrc().includes(line));
    assert.ok(fs.readFileSync(path.join(SHELL, 'test', 'chat-harness', 'main.cjs'), 'utf8').includes(line));
  });

  test('VIBE_PAGE_PLAN 2: the page window messages go where they belong, from whom they may come', () => {
    stubElectron();
    const { installPageWindow } = require(path.join(BUILD, 'pageWindow.js'));
    /** @type {Record<string, Function>} */ const handlers = {};
    const ipc = {
      handle: (/** @type {string} */ n, /** @type {Function} */ f) => { handlers[n] = f; },
      on: (/** @type {string} */ n, /** @type {Function} */ f) => { handlers[n] = f; },
    };
    const makeWin = () => {
      /** @type {Record<string, Function[]>} */ const ev = {};
      /** @type {any[]} */ const sent = [];
      return {
        destroyed: false, sent,
        webContents: { send: (/** @type {string} */ ch, /** @type {any} */ m) => sent.push([ch, m]), on: () => {} },
        isDestroyed() { return this.destroyed; }, isMinimized: () => false, restore() {}, show() {}, focus() {},
        on: (/** @type {string} */ n, /** @type {Function} */ f) => { (ev[n] = ev[n] || []).push(f); },
        close() { this.destroyed = true; for (const f of ev.closed || []) f(); },
      };
    };
    const main = makeWin();
    /** @type {any[]} */ const made = [];
    const pw = installPageWindow({ ipc, mainWindow: () => main, createWindow: () => { const w = makeWin(); made.push(w); return w; } });
    const target = { threadId: 't1', msgId: 'm1', fences: [{ lang: 'html', code: '<p>x</p>' }], pageIndex: 0, edits: {} };
    const stranger = { sender: {} };

    assert.equal(handlers['page-window-open'](stranger, target).ok, false, 'only the main window opens it');
    assert.equal(made.length, 0);
    assert.equal(handlers['page-window-open']({ sender: main.webContents }, { ...target, pageIndex: 9 }).ok, false, 'not a page');
    assert.equal(made.length, 0);
    assert.equal(handlers['page-window-open']({ sender: main.webContents }, target).ok, true);
    assert.equal(made.length, 1);
    const win = made[0];
    assert.deepEqual(win.sent, [], 'nothing before the window says it is ready');
    handlers['page-window-ready'](stranger);
    assert.deepEqual(win.sent, [], 'a ready from another window is not this one');
    handlers['page-window-ready']({ sender: win.webContents });
    assert.deepEqual(win.sent, [['page-window', { type: 'load', target }]]);

    handlers['page-window-edits']({ sender: main.webContents }, { threadId: 't1', msgId: 'm1', edits: { 0: 'x' } });
    handlers['page-window-edits']({ sender: win.webContents }, { threadId: 't1', msgId: 'm1', edits: { zero: 'x' } });
    assert.deepEqual(main.sent, [], 'edits only from the page window, and only edits');
    handlers['page-window-edits']({ sender: win.webContents }, { threadId: 't1', msgId: 'm1', edits: { 0: 'y' } });
    assert.deepEqual(main.sent, [['page-window', { type: 'edits', threadId: 't1', msgId: 'm1', edits: { 0: 'y' } }]]);

    // A second Pop out: the same window, the page at once.
    const second = { ...target, msgId: 'm2' };
    handlers['page-window-open']({ sender: main.webContents }, second);
    assert.equal(made.length, 1);
    assert.deepEqual(win.sent[1], ['page-window', { type: 'load', target: second }]);
    // Edits only for a page this window was given (review 2026-11-19 L5): the first page's last typing, flushed as the
    // second arrives, still passes; an answer it never showed does not.
    handlers['page-window-edits']({ sender: win.webContents }, { threadId: 't1', msgId: 'm9', edits: { 0: 'z' } });
    assert.equal(main.sent.length, 1, 'an answer this window never showed: dropped');
    handlers['page-window-edits']({ sender: win.webContents }, { threadId: 't1', msgId: 'm1', edits: { 0: 'flushed' } });
    assert.deepEqual(main.sent[1], ['page-window', { type: 'edits', threadId: 't1', msgId: 'm1', edits: { 0: 'flushed' } }], 'the page before, flushed on the switch');
    main.sent.splice(1);
    // Closed: the main window hears it; the next Pop out makes a new window, which waits for its own ready.
    pw.close();
    assert.deepEqual(main.sent[1], ['page-window', { type: 'closed' }]);
    assert.equal(pw.current(), null);
    handlers['page-window-open']({ sender: main.webContents }, target);
    assert.equal(made.length, 2);
    assert.deepEqual(made[1].sent, []);
    handlers['page-window-edits']({ sender: win.webContents }, { threadId: 't1', msgId: 'm1', edits: null });
    assert.equal(main.sent.length, 2, 'the closed window speaks for nothing');
  });

  test('VIBE_PAGE_PLAN 2, review L6: quitting closes the page window first and waits a moment for its last edits', async () => {
    stubElectron();
    const { installPageWindow } = require(path.join(BUILD, 'pageWindow.js'));
    /** @type {Record<string, Function>} */ const handlers = {};
    const ipc = { handle: (/** @type {string} */ n, /** @type {Function} */ f) => { handlers[n] = f; }, on: (/** @type {string} */ n, /** @type {Function} */ f) => { handlers[n] = f; } };
    const makeWin = () => {
      /** @type {Record<string, Function[]>} */ const ev = {};
      /** @type {any[]} */ const sent = [];
      return {
        destroyed: false, sent,
        webContents: { send: (/** @type {string} */ ch, /** @type {any} */ m) => sent.push([ch, m]), on: () => {} },
        isDestroyed() { return this.destroyed; }, isMinimized: () => false, restore() {}, show() {}, focus() {},
        on: (/** @type {string} */ n, /** @type {Function} */ f) => { (ev[n] = ev[n] || []).push(f); },
        // As Electron does: the page's pagehide message (its last edits) is handled before `closed`.
        close() { if (this.onClosing) this.onClosing(); this.destroyed = true; for (const f of ev.closed || []) f(); },
      };
    };
    const main = makeWin();
    /** @type {any[]} */ const made = [];
    const pw = installPageWindow({ ipc, mainWindow: () => main, createWindow: () => { const w = makeWin(); made.push(w); return w; } });
    let t = Date.now();
    await pw.closeAndFlush();
    assert.ok(Date.now() - t < 100, 'no page window: nothing to wait for');
    handlers['page-window-open']({ sender: main.webContents }, { threadId: 't1', msgId: 'm1', fences: [{ lang: 'html', code: '<p>x</p>' }], pageIndex: 0, edits: {} });
    const w = made[0];
    handlers['page-window-ready']({ sender: w.webContents });
    w.onClosing = () => handlers['page-window-edits']({ sender: w.webContents }, { threadId: 't1', msgId: 'm1', edits: { 0: 'typed last' } });
    t = Date.now();
    await pw.closeAndFlush();
    assert.equal(w.destroyed, true, 'the page window is closed');
    assert.deepEqual(main.sent.find((m) => m[1] && m[1].type === 'edits'), ['page-window', { type: 'edits', threadId: 't1', msgId: 'm1', edits: { 0: 'typed last' } }], 'its last edits reached the main window, still open');
    assert.ok(Date.now() - t >= 250, 'and quitting waited a moment for the main window to write them');
    const src = fs.readFileSync(path.join(SHELL, 'src', 'main', 'index.ts'), 'utf8');
    // Since 2026-12-10 (archive A5) the main window then saves the reply on its way: the page window still goes first.
    assert.match(src, /const windows = \(async \(\) => \{ if \(pageWindows\) await pageWindows\.closeAndFlush\(\); await saveWindowBeforeQuit\(\); \}\)\(\);/, 'before-quit closes the page window first, then the main window saves');
    assert.match(src, /const cleanup = Promise\.allSettled\(\[windows,/, 'both with the cleanup, while the main window is still open');
  });

  test('the installed app starts Open WebUI with its own copy of our launcher, else with the bundle\'s; loaded a second time, the launcher starts nothing', async () => {
    stubElectron(); const { resolveSidecarCommand } = require(path.join(BUILD, 'paths.js')); const packed = fakeApp.isPackaged;
    const there = tempDir('launcher'); const launcher = fs.readFileSync(path.join(SHELL, '..', 'sidecar', 'launcher.py'), 'utf8');
    try {
      /** @type {any} */ (fakeApp).isPackaged = true;
      await withEnv({ LOL_SIDECAR_CMD: undefined }, () => {
        assert.match(resolveSidecarCommand(there).args[0], /sidecar[\\/]launcher\.py$/, 'none beside the app: the bundle\'s');
        fs.writeFileSync(path.join(there, 'launcher.py'), launcher);
        assert.deepEqual(resolveSidecarCommand(there).args, [path.join(there, 'launcher.py'), 'serve']);
      });
    } finally { /** @type {any} */ (fakeApp).isPackaged = packed; }
    assert.match(fs.readFileSync(path.join(SHELL, 'electron-builder.yml'), 'utf8').replace(/\r/g, ''), /\nextraResources:\n  - from: \.\.\/sidecar\/launcher\.py\n    to: launcher\.py\n/, 'it travels with the app');
    // Open WebUI reads a schedule in a process that loads this file once more (docs/spike/runs/owui_automations_check.js, against the real one).
    const code = launcher.split(/\r?\n/).filter((l) => l.trim() && !l.startsWith('#')); assert.equal(code[0], 'if __name__ == "__main__":'); assert.ok(code.slice(1).every((l) => l.startsWith('    ')), 'everything is under it');
  });

  test('cleanup', () => {
    const { removeTree } = require(path.join(BUILD, 'removeTree.js'));
    for (const d of temps) { try { removeTree(d); } catch { /* best effort */ } }
  });
};
