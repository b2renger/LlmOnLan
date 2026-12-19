// The sheet's formula engine, as SHEET.md states it: a tokenizer, a parser to a tree, and a walk with a memo that
// marks the cells on a loop.
const E = (code) => ({ err: code });
const isErr = (v) => v !== null && typeof v === 'object';
const ADDRESS = /^[A-Z][1-9][0-9]?$/;
const FIXED = { IF: 3, NOT: 1, ROUND: 2, ABS: 1, LEN: 1, UPPER: 1 };
const KNOWN = new Set(['SUM', 'AVERAGE', 'MIN', 'MAX', 'COUNT', 'IF', 'AND', 'OR', 'NOT', 'ROUND', 'ABS', 'LEN', 'UPPER', 'CONCAT']);

function tokenize(s) {
    const toks = [];
    const re = /\s+|(\d+\.?\d*(?:[eE][+-]?\d+)?|\.\d+(?:[eE][+-]?\d+)?)|"((?:[^"]|"")*)"|([A-Za-z$][A-Za-z0-9$]*)|(<>|<=|>=|[-+*/^&=<>(),:])|(.)/gy;
    let m;
    while ((m = re.exec(s))) {
        if (m[1] !== undefined) toks.push({ t: 'num', v: Number(m[1]) });
        else if (m[2] !== undefined) toks.push({ t: 'str', v: m[2].replace(/""/g, '"') });
        else if (m[3] !== undefined) toks.push({ t: 'id', v: m[3].replace(/\$/g, '').toUpperCase() });
        else if (m[4] !== undefined) toks.push({ t: 'op', v: m[4] });
        else if (m[5] !== undefined) throw new SyntaxError('unexpected ' + m[5]);
    }
    return toks;
}

function parse(text) {
    const toks = tokenize(text);
    let i = 0;
    const isOp = (...vs) => i < toks.length && toks[i].t === 'op' && vs.includes(toks[i].v);
    const need = (v) => { if (!isOp(v)) throw new SyntaxError('expected ' + v); i++; };
    const ref = (name) => (ADDRESS.test(name) ? { k: 'ref', a: name } : { k: 'lit', v: E('#REF!') });
    function primary() {
        const k = toks[i];
        if (!k) throw new SyntaxError('unexpected end');
        i++;
        if (k.t === 'num') return { k: 'lit', v: k.v };
        if (k.t === 'str') return { k: 'lit', v: k.v };
        if (k.t === 'id') {
            if (isOp('(')) {
                i++;
                const args = [];
                if (!isOp(')')) {
                    do {
                        const a = comparison();
                        if (isOp(':')) {
                            i++;
                            const b = primary();
                            const ok = (n) => n.k === 'ref' || (n.k === 'lit' && isErr(n.v) && n.v.err === '#REF!');
                            if (!ok(a) || !ok(b)) throw new SyntaxError('a range needs two addresses');
                            args.push(a.k === 'ref' && b.k === 'ref' ? { k: 'range', a: a.a, b: b.a } : { k: 'lit', v: E('#REF!') });
                        } else args.push(a);
                    } while (isOp(',') && ++i);
                }
                need(')');
                if (k.v in FIXED && args.length !== FIXED[k.v]) throw new SyntaxError('wrong number of inputs');
                return { k: 'call', f: k.v, args };
            }
            if (k.v === 'TRUE' || k.v === 'FALSE') return { k: 'lit', v: k.v === 'TRUE' };
            if (/^[A-Z]+[0-9]+$/.test(k.v)) return ref(k.v);
            return { k: 'lit', v: E('#NAME?') };
        }
        if (k.t === 'op' && k.v === '(') { const e = comparison(); need(')'); return e; }
        throw new SyntaxError('unexpected ' + k.v);
    }
    function power() {
        const base = primary();
        if (isOp('^')) { i++; return { k: 'bin', op: '^', a: base, b: signed() }; }
        return base;
    }
    function signed() {
        if (isOp('-', '+')) { const op = toks[i++].v; const a = signed(); return op === '-' ? { k: 'neg', a } : { k: 'pos', a }; }
        return power();
    }
    const left = (next, ...ops) => () => {
        let a = next();
        while (isOp(...ops)) { const op = toks[i++].v; a = { k: 'bin', op, a, b: next() }; }
        return a;
    };
    const product = left(signed, '*', '/');
    const sum = left(product, '+', '-');
    const joined = left(sum, '&');
    function comparison() {
        const a = joined();
        if (isOp('=', '<>', '<', '>', '<=', '>=')) { const op = toks[i++].v; return { k: 'cmp', op, a, b: joined() }; }
        return a;
    }
    const tree = comparison();
    if (i < toks.length) throw new SyntaxError('unexpected ' + toks[i].v);
    return tree;
}

const text = (v) => (v === null ? '' : typeof v === 'boolean' ? (v ? 'TRUE' : 'FALSE') : String(v));
const number = (v) => (isErr(v) ? v : typeof v === 'number' ? v : v === null ? 0 : typeof v === 'boolean' ? (v ? 1 : 0) : E('#VALUE!'));
const truth = (v) => (isErr(v) ? v : typeof v === 'boolean' ? v : typeof v === 'number' ? v !== 0 : v === null ? false : E('#VALUE!'));
const finite = (n) => (Number.isFinite(n) ? n : E('#VALUE!'));

function evaluate(cells) {
    const input = {};
    for (const [key, raw] of Object.entries(cells)) {
        const t = String(raw).trim();
        if (t === '') continue;
        const addr = String(key).trim().toUpperCase();
        if (t[0] === '=') { try { input[addr] = { tree: parse(t.slice(1)) }; } catch { input[addr] = { value: E('#ERROR!') }; } }
        else if (/^[+-]?(\d+\.?\d*|\.\d+)(e[+-]?\d+)?$/i.test(t)) input[addr] = { value: Number(t) };
        else if (/^(true|false)$/i.test(t)) input[addr] = { value: t.toLowerCase() === 'true' };
        else input[addr] = { value: t };
    }
    const done = {}, onLoop = new Set(), stack = [];
    const cell = (addr) => {
        if (addr in done) return done[addr];
        const c = input[addr];
        if (!c) return null;
        if (!c.tree) return (done[addr] = c.value);
        const at = stack.indexOf(addr);
        if (at >= 0) { for (const a of stack.slice(at)) onLoop.add(a); return E('#CYCLE!'); }
        stack.push(addr);
        let v = walk(c.tree);
        stack.pop();
        if (onLoop.has(addr)) v = E('#CYCLE!');
        return (done[addr] = v);
    };
    const rangeCells = (a, b) => {
        const c1 = Math.min(a.charCodeAt(0), b.charCodeAt(0)), c2 = Math.max(a.charCodeAt(0), b.charCodeAt(0));
        const r1 = Math.min(+a.slice(1), +b.slice(1)), r2 = Math.max(+a.slice(1), +b.slice(1));
        const out = [];
        for (let r = r1; r <= r2; r++) for (let c = c1; c <= c2; c++) out.push(String.fromCharCode(c) + r);
        return out;
    };
    // The inputs of a function, flattened: [value, fromRange].
    const inputsOf = (args) => {
        const out = [];
        for (const a of args) {
            if (a.k === 'range') for (const addr of rangeCells(a.a, a.b)) out.push([cell(addr), true]);
            else out.push([walk(a), false]);
        }
        return out;
    };
    function walk(n) {
        if (n.k === 'lit') return n.v;
        if (n.k === 'ref') return cell(n.a);
        if (n.k === 'range') return E('#ERROR!');
        if (n.k === 'neg' || n.k === 'pos') { const v = number(walk(n.a)); return isErr(v) ? v : n.k === 'neg' ? -v : v; }
        if (n.k === 'bin') {
            const l = walk(n.a), r = walk(n.b);
            if (n.op === '&') return isErr(l) ? l : isErr(r) ? r : text(l) + text(r);
            const a = number(l), b = number(r);
            if (isErr(l)) return l;
            if (isErr(r)) return r;
            if (isErr(a)) return a;
            if (isErr(b)) return b;
            if (n.op === '+') return finite(a + b);
            if (n.op === '-') return finite(a - b);
            if (n.op === '*') return finite(a * b);
            if (n.op === '/') return b === 0 ? E('#DIV/0!') : finite(a / b);
            return finite(Math.pow(a, b));
        }
        if (n.k === 'cmp') {
            const l = walk(n.a), r = walk(n.b);
            if (isErr(l)) return l;
            if (isErr(r)) return r;
            let a, b;
            if (typeof l === 'string' && typeof r === 'string') { a = l.toLowerCase(); b = r.toLowerCase(); }
            else if (typeof l === 'string' || typeof r === 'string') return E('#VALUE!');
            else { a = number(l); b = number(r); }
            return n.op === '=' ? a === b : n.op === '<>' ? a !== b : n.op === '<' ? a < b : n.op === '>' ? a > b : n.op === '<=' ? a <= b : a >= b;
        }
        const f = n.f;
        if (!KNOWN.has(f)) return E('#NAME?');
        if (f === 'IF') { const c = truth(walk(n.args[0])); return isErr(c) ? c : walk(c ? n.args[1] : n.args[2]); }
        if (f === 'SUM' || f === 'AVERAGE' || f === 'MIN' || f === 'MAX' || f === 'COUNT') {
            const nums = [];
            for (const [v, inRange] of inputsOf(n.args)) {
                if (isErr(v)) return v;
                if (typeof v === 'number') nums.push(v);
                else if (!inRange && f !== 'COUNT') { const x = number(v); if (isErr(x)) return x; nums.push(x); }
            }
            if (f === 'COUNT') return nums.length;
            if (f === 'SUM') return finite(nums.reduce((s, x) => s + x, 0));
            if (f === 'AVERAGE') return nums.length ? finite(nums.reduce((s, x) => s + x, 0) / nums.length) : E('#DIV/0!');
            return nums.length ? (f === 'MIN' ? Math.min(...nums) : Math.max(...nums)) : 0;
        }
        if (f === 'AND' || f === 'OR') {
            let all = true, any = false;
            for (const [v, inRange] of inputsOf(n.args)) {
                if (isErr(v)) return v;
                if (inRange && (typeof v === 'string' || v === null)) continue;
                const t = truth(v);
                if (isErr(t)) return t;
                all = all && t; any = any || t;
            }
            return f === 'AND' ? all : any;
        }
        if (f === 'CONCAT') {
            let s = '';
            for (const [v] of inputsOf(n.args)) { if (isErr(v)) return v; s += text(v); }
            return s;
        }
        const vals = n.args.map(walk);
        for (const v of vals) if (isErr(v)) return v;
        if (f === 'NOT') { const t = truth(vals[0]); return isErr(t) ? t : !t; }
        if (f === 'LEN') return text(vals[0]).length;
        if (f === 'UPPER') return text(vals[0]).toUpperCase();
        const x = number(vals[0]);
        if (isErr(x)) return x;
        if (f === 'ABS') return Math.abs(x);
        const d = number(vals[1]);
        if (isErr(d)) return d;
        const p = Math.pow(10, Math.abs(Math.trunc(d)));
        const r = Math.trunc(d) >= 0 ? Math.round(Math.abs(x) * p) / p : Math.round(Math.abs(x) / p) * p;
        return finite(x < 0 ? -r : r);
    }
    const out = {};
    for (const addr of Object.keys(input)) {
        const v = cell(addr);
        out[addr] = isErr(v) ? v.err : v === null ? 0 : v;
    }
    return out;
}

module.exports = { evaluate };
