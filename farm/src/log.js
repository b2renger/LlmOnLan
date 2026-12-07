// Tiny logger — dependency-free ANSI, auto-disabled when not a TTY or NO_COLOR.

const useColor = process.stdout.isTTY && !process.env.NO_COLOR;
const c = (code) => (s) => (useColor ? `\x1b[${code}m${s}\x1b[0m` : String(s));

const paint = {
    dim: c('2'),
    bold: c('1'),
    red: c('31'),
    green: c('32'),
    yellow: c('33'),
    blue: c('34'),
    cyan: c('36'),
    grey: c('90'),
};

const TAG = paint.bold(paint.cyan('lol'));

function info(msg) { console.log(`${TAG} ${msg}`); }
function step(msg) { console.log(`${TAG} ${paint.blue('›')} ${msg}`); }
function ok(msg) { console.log(`${TAG} ${paint.green('✓')} ${msg}`); }
function warn(msg) { console.warn(`${TAG} ${paint.yellow('!')} ${msg}`); }
function err(msg) { console.error(`${TAG} ${paint.red('✗')} ${msg}`); }
function plain(msg) { console.log(msg); }

// Prefix a child process's lines so its logs are distinguishable in `lol up`. `skip` (a RegExp) drops the lines a
// busy service writes for every request. A stream's chunks (Buffers) are joined into whole lines first: a line cut
// between two chunks was two half-lines that `skip` did not match (document search's per-text lines reached the log,
// 2026-12-07). A string is taken as whole lines (vllm.js runCmd's onLine). A last line with no newline is written
// once its stream has been quiet for 250 ms.
function childPrefix(name, skip = null) {
    const tag = paint.grey(`[${name}]`);
    const emit = (line) => { if (line.length && !(skip && skip.test(line))) console.log(`${tag} ${line}`); };
    let carry = ''; let timer = null;
    const flush = () => { timer = null; const line = carry; carry = ''; emit(line); };
    return (chunk) => {
        if (typeof chunk === 'string') { for (const line of chunk.split(/\r?\n/)) emit(line); return; }
        const lines = (carry + chunk.toString()).split(/\r?\n/);
        carry = lines.pop();
        for (const line of lines) emit(line);
        if (timer) clearTimeout(timer);
        timer = carry ? setTimeout(flush, 250) : null;
        if (timer && timer.unref) timer.unref();
    };
}

module.exports = { info, step, ok, warn, err, plain, childPrefix, paint };
