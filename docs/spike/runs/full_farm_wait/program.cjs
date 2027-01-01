// One question by a program that is not ours, to a full farm on loopback (gate.cjs): how long until its answer, or until it gives up.
//   node program.cjs <cline|claude> <the program's file> <gate port> <label> <work folder> <results.jsonl> [seconds at most, 300]
// Its home, its data and its project are folders of the work folder; every way out but the gate is an address where nothing listens.
const fs = require('fs'), path = require('path'); const { spawn } = require('child_process');
const [,, kind, bin, port, label, work, out, most = '300'] = process.argv; const dir = path.resolve(work, label.replace(/\W+/g, '-')); fs.rmSync(dir, { recursive: true, force: true });
const J = (...a) => path.join(dir, ...a); for (const d of ['home', 'appdata', 'localappdata', 'tmp', 'project', 'data/data/settings', 'cfg']) fs.mkdirSync(J(d), { recursive: true });
const sys = process.env.SystemRoot; const P = 'http://127.0.0.1:9'; const base = `http://127.0.0.1:${port}`; const ask = 'Say hello. Do not use any tool.';
const env = { SystemRoot: sys, windir: sys, SystemDrive: process.env.SystemDrive, ComSpec: process.env.ComSpec, PATH: process.env.PATH, PATHEXT: process.env.PATHEXT, ProgramData: process.env.ProgramData, ProgramFiles: process.env.ProgramFiles, NUMBER_OF_PROCESSORS: '4',
  HOME: J('home'), USERPROFILE: J('home'), APPDATA: J('appdata'), LOCALAPPDATA: J('localappdata'), TEMP: J('tmp'), TMP: J('tmp'), HTTP_PROXY: P, HTTPS_PROXY: P, http_proxy: P, https_proxy: P, NO_PROXY: '127.0.0.1,localhost', no_proxy: '127.0.0.1,localhost' };
let args;
if (kind === 'cline') {
  const set = J('data/data/settings'); const w = (f, o) => fs.writeFileSync(path.join(set, f), JSON.stringify(o));
  w('providers.json', { version: 1, lastUsedProvider: 'openai-compatible', modes: {}, providers: { 'openai-compatible': { settings: { provider: 'openai-compatible', apiKey: 'lol', model: 'assistant', baseUrl: `${base}/v1` }, updatedAt: new Date().toISOString(), tokenSource: 'manual' } } });
  w('global-settings.json', { telemetryOptOut: true, autoUpdateEnabled: false });
  Object.assign(env, { CLINE_DIR: J('data'), CLINE_SESSION_BACKEND_MODE: 'local', CLINE_HUB_PORT: String(20000 + +port % 1000), CLINE_TRUST_WORKSPACE: '1', CLINE_NO_AUTO_UPDATE: '1', CLINE_TELEMETRY_DISABLED: '1', DO_NOT_TRACK: '1' });
  args = ['--act', '--auto-approve', 'false', '--json', '-c', J('project'), ask];
} else {
  Object.assign(env, { ANTHROPIC_BASE_URL: base, ANTHROPIC_AUTH_TOKEN: 'lol', CLAUDE_CONFIG_DIR: J('cfg'), CLAUDE_CODE_DISABLE_NONESSENTIAL_TRAFFIC: '1', CLAUDE_CODE_DISABLE_OFFICIAL_MARKETPLACE_AUTOINSTALL: '1', CLAUDE_CODE_MAX_CONTEXT_TOKENS: '200000' });
  for (const k of ['ANTHROPIC_MODEL', 'ANTHROPIC_DEFAULT_OPUS_MODEL', 'ANTHROPIC_DEFAULT_SONNET_MODEL', 'ANTHROPIC_DEFAULT_HAIKU_MODEL', 'ANTHROPIC_DEFAULT_FABLE_MODEL']) env[k] = 'assistant';
  args = ['-p', ask, '--output-format', 'text', '--max-turns', '1'];
}
const t0 = Date.now(); const c = spawn(bin, args, { cwd: J('project'), env, windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'] }); let o = '', e = '', cut = false;
c.stdout.on('data', (d) => { o += d; }); c.stderr.on('data', (d) => { e += d; }); const k = setTimeout(() => { cut = true; c.kill(); }, +most * 1000);
c.on('close', (code) => { clearTimeout(k); const all = o + e; const said = /hello from \w+/.exec(all) || /All \d+ seats on this server are in use\.[^"\\]{0,60}|This farm's model is starting[^"\\]{0,40}/.exec(all);
  const line = { what: kind, label, seconds: Math.round((Date.now() - t0) / 1000), cut, code, said: said ? said[0] : all.trim().slice(-160) }; fs.appendFileSync(out, JSON.stringify(line) + '\n'); console.log(JSON.stringify(line)); });
