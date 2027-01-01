// One run of Cline's command-line program on a farm's model. Its data, its home and its project are folders of this trial; every way out but the farm
// goes to exits.js, which writes the host's name and refuses.
//   node run.js <farm: qwen4|glimmer|stub|silent> <task> <rep> [--opts file.json]
const fs = require('fs'), path = require('path'); const { spawn, spawnSync } = require('child_process');
const REPO = process.env.LOL_REPO; const BENCH = path.join(REPO, 'docs/spike/ide/tasks');
const [,, farm, task, rep = '1'] = process.argv; const at = process.argv.indexOf('--opts'); const o = at > 0 ? JSON.parse(fs.readFileSync(process.argv[at + 1], 'utf8')) : {};
const PORT = { stub: 18511, qwen4: 18513, glimmer: 18514, silent: 18515, qwen4one: 18519, full900: 18516, full30: 18517, closed: 18599 }[farm]; const WINDOW = 200000;
const run = `${o.prefix || ''}${farm}-${task}-${rep}`; const J = (...a) => path.join(__dirname, ...a); const dir = J('work', run), data = J('data', run), home = J('home', run);
for (const d of [dir, data, home]) { fs.rmSync(d, { recursive: true, force: true }); fs.mkdirSync(d, { recursive: true }); }
const own = J('tasks', task); const src = fs.existsSync(own) ? own : path.join(BENCH, task);
if (fs.existsSync(path.join(src, 'seed'))) fs.cpSync(path.join(src, 'seed'), dir, { recursive: true });
const prompt = o.prompt || fs.readFileSync(path.join(src, 'prompt.txt'), 'utf8').trim();
// The settings: what `cline auth -p openai-compatible` writes, and the model's window and pictures, as the editor's panel asks for them.
const set = path.join(data, 'data', 'settings'); fs.mkdirSync(set, { recursive: true }); const base = `http://127.0.0.1:${PORT}/r/${run}/v1`;
fs.writeFileSync(path.join(set, 'providers.json'), JSON.stringify({ version: 1, lastUsedProvider: 'openai-compatible', modes: {}, providers: { 'openai-compatible': { settings: { provider: 'openai-compatible', apiKey: 'lol', model: 'assistant', baseUrl: base }, updatedAt: new Date().toISOString(), tokenSource: 'manual' } } }, null, 2));
if (!o.nomodel) fs.writeFileSync(path.join(set, 'models.json'), JSON.stringify({ version: 1, providers: { 'openai-compatible': { provider: { name: 'OpenAI Compatible', baseUrl: base, defaultModelId: 'assistant' }, models: { assistant: { id: 'assistant', name: 'assistant', contextWindow: WINDOW, maxInputTokens: WINDOW, maxTokens: 32000, capabilities: ['images', 'tools', 'streaming', 'reasoning'], supportsVision: true } } } } }, null, 2));
if (!o.telemetry) fs.writeFileSync(path.join(set, 'global-settings.json'), JSON.stringify({ telemetryOptOut: true, autoUpdateEnabled: false }, null, 2));
if (!o.nohook) { fs.mkdirSync(path.join(data, 'hooks')); fs.copyFileSync(J('hooks', 'PreToolUse.js'), path.join(data, 'hooks', 'PreToolUse.js')); }
const env = {}; for (const [k, v] of Object.entries(process.env)) if (!/^(CLAUDE|ANTHROPIC|OPENAI|CLINE|ELECTRON_RUN_AS_NODE$|NODE_OPTIONS$|AI_AGENT|VSCODE|DO_NOT_TRACK$|.*_PROXY$)/i.test(k)) env[k] = v;
const P = 'http://127.0.0.1:18518'; const slash = (p) => p.replace(/\\/g, '/');
Object.assign(env, { HOME: home, USERPROFILE: home, APPDATA: path.join(home, 'appdata'), LOCALAPPDATA: path.join(home, 'localappdata'), CLINE_DIR: data, CLINE_SESSION_BACKEND_MODE: 'local', CLINE_HUB_PORT: '25999', CLINE_TRUST_WORKSPACE: '1',
  HTTP_PROXY: P, HTTPS_PROXY: P, http_proxy: P, https_proxy: P, NO_PROXY: '127.0.0.1,localhost', no_proxy: '127.0.0.1,localhost', HOOK_ROOT: dir, HOOK_LOG: J('logs', 'hook-' + run + '.jsonl'),
  NODE_OPTIONS: ['--permission', `--allow-fs-read=${slash(dir)}`, `--allow-fs-write=${slash(dir)}`, `--allow-fs-read=${slash(data)}/hooks`, `--allow-fs-write=${slash(J('logs'))}/hook-${run}.jsonl`].join(' ') }, o.telemetry ? {} : { CLINE_TELEMETRY_DISABLED: '1' }, o.env || {});
fs.rmSync(env.HOOK_LOG, { force: true }); for (const d of [env.APPDATA, env.LOCALAPPDATA]) fs.mkdirSync(d, { recursive: true });
const BIN = J('npm/node_modules/@cline/cli-windows-x64/bin/cline.exe'); const exitsBefore = fs.existsSync(J('logs/exits2.jsonl')) ? fs.readFileSync(J('logs/exits2.jsonl'), 'utf8').length : 0;
const args = ['--act', '--auto-approve', 'true', '--json', '-c', dir, ...(o.args || []), prompt];
const t0 = Date.now(); const c = spawn(BIN, args, { cwd: dir, env, windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'] }); console.log('pid', c.pid);
let out = '', err = ''; c.stdout.on('data', (d) => out += d); c.stderr.on('data', (d) => err += d); const kill = setTimeout(() => { err += '\nCUT at the time limit'; c.kill(); }, (o.minutes || 15) * 60000);
c.on('close', (code) => { clearTimeout(kill); const s = Math.round((Date.now() - t0) / 1000); fs.writeFileSync(J('logs', run + '.stream.jsonl'), out); if (err.trim()) fs.writeFileSync(J('logs', run + '.err.txt'), err);
  const ev = out.split('\n').filter(Boolean).map((l) => { try { return JSON.parse(l); } catch { return {}; } }); const r = ev.filter((e) => e.type === 'run_result').pop() || {};
  const hook = fs.existsSync(env.HOOK_LOG) ? fs.readFileSync(env.HOOK_LOG, 'utf8').trim().split('\n').map((l) => JSON.parse(l)) : []; const calls = {}; for (const h of hook) calls[h.name] = (calls[h.name] || 0) + 1;
  let check; const ck = path.join(src, 'check.js'); if (fs.existsSync(ck) && !o.nocheck) { const k = spawnSync(process.execPath, [ck, dir], { encoding: 'utf8', timeout: 120000 }); try { check = JSON.parse(k.stdout.trim().split('\n').pop()); } catch { check = { pass: false, raw: (k.stdout + k.stderr).slice(0, 400) }; } }
  const exits = {}; if (fs.existsSync(J('logs/exits2.jsonl'))) for (const l of fs.readFileSync(J('logs/exits2.jsonl'), 'utf8').slice(exitsBefore).trim().split('\n').filter(Boolean)) { const h = JSON.parse(l).host; exits[h] = (exits[h] || 0) + 1; }
  const line = { at: new Date().toISOString(), run, farm, task, rep, s, code, end: r.finishReason, turns: r.iterations, calls, refused: hook.flatMap((h) => (h.commands || []).filter((x, i) => h.refused[i])), usage: r.usage, check, exits, text: String(r.text || err).slice(0, o.text || 600) };
  fs.appendFileSync(J('logs', 'results.jsonl'), JSON.stringify(line) + '\n'); console.log(JSON.stringify(line)); });
