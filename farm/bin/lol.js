#!/usr/bin/env node
// lol — the LlmOnLan farm CLI. One declarative config; the CLI orchestrates
// Ollama + a generated LiteLLM proxy + a LAN discovery beacon.

const log = require('../src/log');
const { farmVersion } = require('../src/snapshot');

const USAGE = `
${log.paint.bold('lol')} — the LlmOnLan farm CLI

  ${log.paint.cyan('lol install')}             One-time bootstrap on a fresh pull: install Ollama
                          + LiteLLM, pull models + preinstall, build the
                          web-search/OCR venvs, document search when it is
                          on (+ llama.cpp when enabled).
  ${log.paint.cyan('lol init')} [--force]      Scaffold a lol.config.json here.
  ${log.paint.cyan('lol up')} | ${log.paint.cyan('serve')}        Ensure Ollama, pick+pull model(s), generate+run
                          the LiteLLM proxy, start the beacon (foreground).
                          ${log.paint.grey('(prompts to choose an installed model; Enter = default)')}
                          ${log.paint.grey('--model <id[=alias][,…]>')} (-m)  serve these, no prompt.
                          ${log.paint.grey('--no-pick')}          skip the prompt, serve the config catalog
                          (needed after adding a model). Also --yes, -y.
                          ${log.paint.grey('--alias <name>')}      expose ONE fixed model id (e.g.
                          "assistant") so switching models never breaks a chat.
                          ${log.paint.grey('--coordinator')}      aggregate LAN peer farms into one
                          balanced endpoint (clients prefer it).
                          ${log.paint.grey('--websearch')} | ${log.paint.grey('--no-websearch')}  host a shared SearXNG
                          so every client gets web search (installed on first use).
                          ${log.paint.grey('--tts')} | ${log.paint.grey('--no-tts')}  host a shared Kokoro neural TTS so
                          every client gets voice output (installed on first use).
                          ${log.paint.grey('--ocr')} | ${log.paint.grey('--no-ocr')}  host shared document OCR so every
                          client can read scanned docs (on by default).
                          ${log.paint.grey('--no-alias')}         ignore the configured model alias.
  ${log.paint.cyan('lol down')}                Stop the proxy, the engine (llama-server, the farm's
                          vLLM), every plugin and the beacon.
  ${log.paint.cyan('lol status')}              Health of each Ollama host + the proxy + loaded models.
  ${log.paint.cyan('lol fleet')}               Show every farm on the LAN (this box + peers): load,
                          VRAM, loaded models, roles.
  ${log.paint.cyan('lol bench')}               Load-test: N concurrent chats → first-token latency +
                          tokens/s (--users N --rounds R --model id --url …).
                          ${log.paint.grey('--people')} (loopback URL) sends each user from its own
                          127.0.0.x, so the seat gate seats each one (they hold
                          their seats ~15 min: a test farm, not a busy one).
                          ${log.paint.grey('--cancel F')} stops that share half-way;
                          ${log.paint.grey('--out file.json')} saves the results.
  ${log.paint.cyan('lol models')} ls|add|rm|pull   Manage the served model catalog.

  -h, --help              Show this help.
  -v, --version           Show the version.

Config is ${log.paint.bold('lol.config.json')} (./ or ./farm/). Models are chosen there or via \`lol models add\`.
`;

async function main() {
    const argv = process.argv.slice(2);
    const cmd = argv[0];
    const rest = argv.slice(1);

    // `lol <command> --help` too: no command reads the flag, so `lol bench --help` ran a real bench against the farm
    // on this computer (2026-12-06), and `up` or `down` would have started or stopped one.
    if (!cmd || cmd === '-h' || cmd === '--help' || cmd === 'help' || rest.includes('-h') || rest.includes('--help')) {
        log.plain(USAGE);
        return 0;
    }
    if (cmd === '-v' || cmd === '--version' || cmd === 'version') {
        log.plain(farmVersion());
        return 0;
    }

    try {
        switch (cmd) {
            case 'install':
            case 'setup':
                return await require('../src/commands/install').run(rest);
            case 'init':
                return require('../src/commands/init').run(rest);
            case 'up':
            case 'serve':
                return await require('../src/commands/up').run(rest);
            case 'down':
            case 'stop':
                return await require('../src/commands/down').run(rest);
            case 'status':
                return await require('../src/commands/status').run(rest);
            case 'fleet':
                return await require('../src/commands/fleet').run(rest);
            case 'bench':
                return await require('../src/commands/bench').run(rest);
            case 'models':
                return await require('../src/commands/models').run(rest);
            default:
                log.err(`Unknown command: ${cmd}`);
                log.plain(USAGE);
                return 1;
        }
    } catch (e) {
        log.err(e.message || String(e));
        if (process.env.LOL_DEBUG) console.error(e);
        return 1;
    }
}

main().then((code) => {
    if (typeof code === 'number' && code !== 0) process.exitCode = code;
}).catch((e) => {
    log.err(e.message || String(e));
    process.exitCode = 1;
});
