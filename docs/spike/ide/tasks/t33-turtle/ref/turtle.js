// The turtle language of LANGUAGE.md: tokens, a recursive-descent parser to a tree, then a walk of the tree.
const ALIAS = { forward: 'fd', back: 'bk', right: 'rt', left: 'lt', penup: 'pu', pendown: 'pd', setheading: 'seth', setpc: 'setcolor' };
const ARITY = { fd: 1, bk: 1, rt: 1, lt: 1, pu: 0, pd: 0, home: 0, setxy: 2, seth: 1 };
const RAD = Math.PI / 180;
const FUNCS = { sqrt: Math.sqrt, abs: Math.abs, sin: (d) => Math.sin(d * RAD), cos: (d) => Math.cos(d * RAD) };
const COMPARE = ['<', '>', '=', '<=', '>=', '<>'];

function tokenize(src) {
    const toks = [];
    const re = /\s+|;[^\n]*|(\d+\.?\d*|\.\d+)|"([A-Za-z_][\w.?]*)|:([A-Za-z_][\w.?]*)|([A-Za-z_][\w.?]*)|(<=|>=|<>|[-+*/<>=()[\]])|(.)/gy;
    let m;
    while ((m = re.exec(src))) {
        if (m[1] !== undefined) toks.push({ t: 'num', v: parseFloat(m[1]) });
        else if (m[2] !== undefined) toks.push({ t: 'quote', v: m[2].toLowerCase() });
        else if (m[3] !== undefined) toks.push({ t: 'var', v: m[3].toLowerCase() });
        else if (m[4] !== undefined) toks.push({ t: 'word', v: m[4].toLowerCase() });
        else if (m[5] !== undefined) toks.push({ t: 'op', v: m[5] });
        else if (m[6] !== undefined) throw new Error('unexpected character: ' + m[6]);
    }
    return toks;
}

function parse(toks) {
    let i = 0;
    // A procedure may be called before its definition: how many inputs each takes is read first.
    const arities = {};
    toks.forEach((k, j) => {
        if (k.t === 'word' && k.v === 'to' && toks[j + 1] && toks[j + 1].t === 'word') {
            let n = 0;
            while (toks[j + 2 + n] && toks[j + 2 + n].t === 'var') n++;
            arities[toks[j + 1].v] = n;
        }
    });
    const procs = {};
    const isOp = (v) => i < toks.length && toks[i].t === 'op' && toks[i].v === v;

    function primary(owner) {
        const k = toks[i];
        const starts = k && (k.t === 'num' || k.t === 'var' || (k.t === 'word' && (k.v === 'repcount' || k.v in FUNCS)) || (k.t === 'op' && k.v === '('));
        if (!starts) throw new Error('not enough inputs to ' + owner);
        i++;
        if (k.t === 'num') return { k: 'num', v: k.v };
        if (k.t === 'var') return { k: 'var', n: k.v };
        if (k.t === 'word') return k.v === 'repcount' ? { k: 'rep' } : { k: 'fn', f: k.v, a: unary(k.v) };
        const e = expr(owner);
        if (!isOp(')')) throw new Error('missing )');
        i++;
        return e;
    }
    function unary(owner) {
        if (isOp('-')) { i++; return { k: 'neg', a: unary(owner) }; }
        return primary(owner);
    }
    function term(owner) {
        let a = unary(owner);
        while (isOp('*') || isOp('/')) { const op = toks[i++].v; a = { k: 'bin', op, a, b: unary(owner) }; }
        return a;
    }
    function sum(owner) {
        let a = term(owner);
        while (isOp('+') || isOp('-')) { const op = toks[i++].v; a = { k: 'bin', op, a, b: term(owner) }; }
        return a;
    }
    function expr(owner) {
        let a = sum(owner);
        while (i < toks.length && toks[i].t === 'op' && COMPARE.includes(toks[i].v)) { const op = toks[i++].v; a = { k: 'cmp', op, a, b: sum(owner) }; }
        return a;
    }
    function block(owner) {
        if (!isOp('[')) throw new Error('not enough inputs to ' + owner);
        i++;
        const body = [];
        while (!isOp(']')) {
            if (i >= toks.length) throw new Error('missing ]');
            body.push(command(false));
        }
        i++;
        return body;
    }
    function inputs(n, owner) {
        const args = [];
        for (let a = 0; a < n; a++) args.push(expr(owner));
        return args;
    }
    function command(top) {
        const k = toks[i];
        if (k.t !== 'word') throw new Error('unknown command: ' + String(k.v));
        i++;
        const written = k.v;
        const name = ALIAS[written] || written;
        if (name === 'to') {
            if (!top) throw new Error('a definition is only allowed at the top level');
            const nameTok = toks[i++];
            if (!nameTok || nameTok.t !== 'word') throw new Error('not enough inputs to to');
            const params = [];
            while (i < toks.length && toks[i].t === 'var') params.push(toks[i++].v);
            const body = [];
            for (;;) {
                if (i >= toks.length) throw new Error('missing end');
                if (toks[i].t === 'word' && toks[i].v === 'end') { i++; break; }
                body.push(command(false));
            }
            procs[nameTok.v] = { params, body };
            return null;
        }
        if (name === 'repeat') { const n = expr(written); return { k: 'repeat', n, body: block(written) }; }
        if (name === 'if') { const c = expr(written); return { k: 'if', c, a: block(written), b: [] }; }
        if (name === 'ifelse') { const c = expr(written); const a = block(written); return { k: 'if', c, a, b: block(written) }; }
        if (name === 'stop') return { k: 'stop' };
        if (name === 'make' || name === 'setcolor') {
            const q = toks[i];
            if (!q || q.t !== 'quote') throw new Error('not enough inputs to ' + written);
            i++;
            return name === 'make' ? { k: 'make', n: q.v, v: expr(written) } : { k: 'color', v: q.v };
        }
        if (name in ARITY) return { k: 'prim', name, args: inputs(ARITY[name], written) };
        if (name in arities) return { k: 'call', name, args: inputs(arities[name], written) };
        throw new Error('unknown command: ' + written);
    }
    const body = [];
    while (i < toks.length) { const c = command(true); if (c) body.push(c); }
    return { body, procs };
}

function run(source, options = {}) {
    const maxSteps = options.maxSteps === undefined ? 100000 : options.maxSteps;
    const { body, procs } = parse(tokenize(String(source)));
    let x = 0, y = 0, h = 0, pen = true, colour = 'black', steps = 0;
    const segments = [];
    const globals = {};
    const reps = [];
    const STOP = Symbol('stop');
    const moveTo = (nx, ny) => {
        if (pen && (nx !== x || ny !== y)) segments.push([x, y, nx, ny, colour]);
        x = nx; y = ny;
    };
    const value = (e, frame) => {
        switch (e.k) {
            case 'num': return e.v;
            case 'var':
                if (frame && e.n in frame) return frame[e.n];
                if (e.n in globals) return globals[e.n];
                throw new Error('unknown variable: ' + e.n);
            case 'rep': return reps.length ? reps[reps.length - 1] : 0;
            case 'neg': return -value(e.a, frame);
            case 'fn': return FUNCS[e.f](value(e.a, frame));
            case 'bin': {
                const a = value(e.a, frame), b = value(e.b, frame);
                if (e.op === '+') return a + b;
                if (e.op === '-') return a - b;
                if (e.op === '*') return a * b;
                if (b === 0) throw new Error('division by zero');
                return a / b;
            }
            default: {
                const a = value(e.a, frame), b = value(e.b, frame);
                return e.op === '<' ? a < b : e.op === '>' ? a > b : e.op === '=' ? a === b : e.op === '<=' ? a <= b : e.op === '>=' ? a >= b : a !== b;
            }
        }
    };
    const exec = (list, frame, depth) => {
        for (const c of list) {
            if (++steps > maxSteps) throw new Error('too many steps');
            if (c.k === 'prim') {
                const a = c.args.map((e) => value(e, frame));
                if (c.name === 'fd' || c.name === 'bk') { const d = c.name === 'fd' ? a[0] : -a[0]; moveTo(x + d * Math.sin(h * RAD), y + d * Math.cos(h * RAD)); }
                else if (c.name === 'rt') h += a[0];
                else if (c.name === 'lt') h -= a[0];
                else if (c.name === 'seth') h = a[0];
                else if (c.name === 'pu') pen = false;
                else if (c.name === 'pd') pen = true;
                else if (c.name === 'home') { moveTo(0, 0); h = 0; }
                else moveTo(a[0], a[1]);
            } else if (c.k === 'color') colour = c.v;
            else if (c.k === 'make') {
                const v = value(c.v, frame);
                if (frame && c.n in frame) frame[c.n] = v; else globals[c.n] = v;
            } else if (c.k === 'repeat') {
                const n = Math.floor(value(c.n, frame));
                for (let r = 1; r <= n; r++) {
                    reps.push(r);
                    const s = exec(c.body, frame, depth);
                    reps.pop();
                    if (s === STOP) return STOP;
                }
            } else if (c.k === 'if') {
                const v = value(c.c, frame);
                if (typeof v !== 'boolean') throw new Error('not true or false');
                if (exec(v ? c.a : c.b, frame, depth) === STOP) return STOP;
            } else if (c.k === 'stop') return STOP;
            else {
                if (depth + 1 > 200) throw new Error('too deep');
                const p = procs[c.name];
                const f = {};
                p.params.forEach((n, j) => { f[n] = value(c.args[j], frame); });
                exec(p.body, f, depth + 1);
            }
        }
        return null;
    };
    exec(body, null, 0);
    const round = (v) => { const r = Math.round(v * 1e6) / 1e6; return r === 0 ? 0 : r; };
    let heading = round(((h % 360) + 360) % 360);
    if (heading === 360) heading = 0;
    return { segments: segments.map((s) => [round(s[0]), round(s[1]), round(s[2]), round(s[3]), s[4]]), x: round(x), y: round(y), heading };
}

module.exports = { run };
