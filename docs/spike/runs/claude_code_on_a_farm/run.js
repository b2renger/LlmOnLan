// One run of the VS Code extension's own Claude Code program on a farm's model, without a window.
//   node run.js <farm: glimmer|qwen4> <task folder name> <rep> [--opts file.json]
// The settings are the ones the report publishes, given as the panel's claudeCode.environmentVariables are: in the program's environment.
const fs = require('fs'), path = require('path'), os = require('os'); const { spawn, spawnSync } = require('child_process');
const REPO = process.env.LOL_REPO; // the repository's folder const BENCH = path.join(REPO, 'docs/spike/ide/tasks');
const [,, farm, task, rep = '1'] = process.argv; const o = process.argv.includes('--opts') ? JSON.parse(fs.readFileSync(process.argv[process.argv.indexOf('--opts') + 1], 'utf8')) : {};
const PORT = { glimmer: 18401, qwen4: 18402 }[farm];
const ext = path.join(os.homedir(), '.vscode', 'extensions'); const BIN = path.join(ext, fs.readdirSync(ext).filter((d) => d.startsWith('anthropic.claude-code-')).sort().pop(), 'resources/native-binary/claude.exe');
const run = `${o.prefix || ''}${farm}-${task}-${rep}`; const dir = path.join(__dirname, 'proj', run); fs.rmSync(dir, { recursive: true, force: true }); fs.mkdirSync(dir, { recursive: true });
const own = path.join(__dirname, 'tasks', task); const src = fs.existsSync(own) ? own : path.join(BENCH, task);
if (fs.existsSync(path.join(src, 'seed'))) fs.cpSync(path.join(src, 'seed'), dir, { recursive: true });
const prompt = o.input ? '' : o.prompt || fs.readFileSync(path.join(src, 'prompt.txt'), 'utf8').trim();
const env = {}; for (const [k, v] of Object.entries(process.env)) if (!/^(CLAUDE|ANTHROPIC|ELECTRON_RUN_AS_NODE$|NODE_OPTIONS$|AI_AGENT|VSCODE)/i.test(k)) env[k] = v;
Object.assign(env, { ANTHROPIC_BASE_URL: `http://127.0.0.1:${PORT}/r/${run}`, ANTHROPIC_AUTH_TOKEN: 'lol', ANTHROPIC_MODEL: 'assistant', ANTHROPIC_DEFAULT_OPUS_MODEL: 'assistant', ANTHROPIC_DEFAULT_SONNET_MODEL: 'assistant', ANTHROPIC_DEFAULT_HAIKU_MODEL: 'assistant', ANTHROPIC_DEFAULT_FABLE_MODEL: 'assistant',
  CLAUDE_CODE_MAX_CONTEXT_TOKENS: '200000', CLAUDE_CODE_DISABLE_NONESSENTIAL_TRAFFIC: '1', CLAUDE_CODE_DISABLE_OFFICIAL_MARKETPLACE_AUTOINSTALL: '1', CLAUDE_CONFIG_DIR: path.join(__dirname, 'cfg', o.cfg || farm) }, o.env || {});
for (const [k, v] of Object.entries(env)) if (v === null) delete env[k];
if (o.settings) { fs.mkdirSync(path.join(dir, '.claude'), { recursive: true }); fs.writeFileSync(path.join(dir, '.claude/settings.local.json'), JSON.stringify(o.settings, null, 2)); }
const args = ['-p', ...(o.input ? ['--input-format', 'stream-json'] : [prompt]), '--output-format', 'stream-json', '--verbose', '--max-turns', String(o.turns || 60), '--permission-mode', o.mode || 'acceptEdits', '--allowedTools', o.allow || 'Read,Write,Edit,Glob,Grep,TodoWrite,Bash(node:*)', ...(o.args || [])];
const t0 = Date.now(); const c = spawn(BIN, args, { cwd: dir, env, windowsHide: true, stdio: [o.input ? 'pipe' : 'ignore', 'pipe', 'pipe'] }); console.log('pid', c.pid);
if (o.input) { c.stdin.write(JSON.stringify(o.input) + '\n'); c.stdin.end(); }
let out = '', err = ''; c.stdout.on('data', (d) => out += d); c.stderr.on('data', (d) => err += d); const kill = setTimeout(() => { err += '\nCUT at the time limit'; c.kill(); }, (o.minutes || 15) * 60000);
c.on('close', (code) => { clearTimeout(kill); fs.writeFileSync(path.join(__dirname, 'logs', run + '.stream.jsonl'), out); if (err.trim()) fs.writeFileSync(path.join(__dirname, 'logs', run + '.err.txt'), err);
  const ev = out.split('\n').filter(Boolean).map((l) => { try { return JSON.parse(l); } catch { return {}; } }); const init = ev.find((e) => e.subtype === 'init') || {}; const r = ev.filter((e) => e.type === 'result').pop() || {};
  const calls = {}; let bad = 0; for (const e of ev) for (const b of (e.message && Array.isArray(e.message.content) ? e.message.content : [])) { if (b.type === 'tool_use') calls[b.name] = (calls[b.name] || 0) + 1; if (b.type === 'tool_result' && b.is_error) bad++; }
  let check; const ck = path.join(src, 'check.js'); if (fs.existsSync(ck) && !o.nocheck) { const k = spawnSync(process.execPath, [ck, dir], { encoding: 'utf8', timeout: 120000 }); try { check = JSON.parse(k.stdout.trim().split('\n').pop()); } catch { check = { pass: false, raw: (k.stdout + k.stderr).slice(0, 400) }; } }
  const line = { at: new Date().toISOString(), run, farm, task, rep, s: Math.round((Date.now() - t0) / 1000), code, end: r.subtype, turns: r.num_turns, calls, badCalls: bad, usage: r.usage && { in: r.usage.input_tokens, cached: r.usage.cache_read_input_tokens, out: r.usage.output_tokens }, denied: (r.permission_denials || []).map((d) => d.tool_name), check, tools: (init.tools || []).length, text: String(r.result || err).slice(0, o.text || 600) };
  fs.appendFileSync(path.join(__dirname, 'logs/results.jsonl'), JSON.stringify(line) + '\n'); console.log(JSON.stringify(line)); });
