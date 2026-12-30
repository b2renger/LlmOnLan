// The small part of Node a program of the coding agent finds when it is run (src/main/runProgram.ts, VIBE_RUN_PLAN).
// It is put in front of the program in a web worker that has no disk, no network and no Node: the project's files are a
// list in memory, and what is not here says so in one sentence. It is no wall: the walls are the window's.
//   nodeLike({ files: { path: text }, others: [path], argv: [what follows `node`], most, cwd? })
// It speaks with postMessage: { out }, { err } as the program prints, then { end: JSON } once.
// The harness scenario k54-run-its-code compares it with the real Node; docs/spike/runs/run-limits/replay.mjs has 130 programs.
globalThis.nodeLike = async ({ files: given, others, argv, most, cwd }) => {
  const ROOT = '/project';
  const post = globalThis.postMessage.bind(globalThis);
  const real = { setTimeout: setTimeout.bind(globalThis), setInterval: setInterval.bind(globalThis), clearTimeout: clearTimeout.bind(globalThis) };
  const MISSING = 'only the project\'s own files and a small part of Node are here (assert, node:test, fs on the project\'s files, path, util, events, url, buffer, os, timers): no network, no packages, no other program';
  /** A part of Node with its missing pieces named: `fs.watch()` says that it is not here, not "is not a function". */
  const part = (name, has) => new Proxy(has, { get: (t, k) => (k in t || typeof k !== 'string' || k === 'then' || k === '__esModule' || k === 'default' ? t[k] : () => { throw new Error(`${name}.${k} is not in this run: ${MISSING}.`); }) });

  // ---- what it prints
  const sent = { out: 0, err: 0 }; let moved = 0;
  const say = (k, text) => {
    moved++;
    if (sent[k] >= most) return;
    const s = String(text).slice(0, most - sent[k]);
    sent[k] += s.length;
    post({ [k]: s });
  };

  // ---- how Node writes a value
  const quote = (s) => (!s.includes("'") ? `'${s}'` : !s.includes('"') ? `"${s}"` : `\`${s}\``).replace(/\n/g, '\\n').replace(/\t/g, '\\t');
  const key = (k) => (typeof k === 'symbol' ? `[${String(k)}]` : /^[A-Za-z_$][\w$]*$/.test(k) ? k : quote(k));
  /** The stack without the lines of this file, so that it names the program's own. */
  const stackOf = (e) => String(e.stack || '').split('\n').filter((l) => !/blob:|^\s+at (async )?(nodeLike|<anonymous>)$/.test(l)).join('\n');
  const showError = (e) => { const s = stackOf(e); const head = `${e.name}: ${e.message}`; return e.message && !s.includes(e.message) ? `${head}\n${s.split('\n').filter((l) => /^\s+at /.test(l)).join('\n')}`.trimEnd() : s || head; };
  const circled = new WeakSet();
  const show = (v, depth = 0, bare = false, seen = []) => {
    const s = write(v, depth, bare, seen);
    return typeof v === 'object' && v && circled.has(v) && !seen.includes(v) && circled.delete(v) ? `<ref *1> ${s}` : s;
  };
  const write = (v, depth, bare, seen) => {
    if (typeof v === 'string') return bare ? v : quote(v);
    if (Object.is(v, -0)) return '-0';
    if (typeof v === 'bigint') return `${v}n`;
    if (typeof v === 'function') return /^class\b/.test(Function.prototype.toString.call(v)) ? `[class ${v.name || '(anonymous)'}]` : `[Function${v.name ? `: ${v.name}` : ' (anonymous)'}]`;
    if (v === null || typeof v !== 'object') return String(v);
    if (seen.includes(v)) { circled.add(v); return '[Circular *1]'; }
    seen = [...seen, v];
    if (v instanceof Error) return depth ? `[${showError(v)}]` : showError(v);
    if (v instanceof Date) return Number.isNaN(+v) ? 'Invalid Date' : v.toISOString();
    if (v instanceof RegExp) return String(v);
    if (v instanceof Promise) return 'Promise { <pending> }';
    const proto = Object.getPrototypeOf(v); const name = proto === null ? '' : v.constructor?.name;
    const list = Array.isArray(v) || (ArrayBuffer.isView(v) && !(v instanceof DataView));
    const tag = proto === null ? '[Object: null prototype] ' : name && name !== 'Object' && name !== 'Array' ? `${name}${list ? `(${v.length})` : v instanceof Map || v instanceof Set ? `(${v.size})` : ''} ` : '';
    if (depth > 2) return list ? '[Array]' : `[${name || 'Object'}]`;
    const inner = (x) => show(x, depth + 1, false, seen);
    const some = (a) => [...a.slice(0, 100).map(inner), ...(a.length > 100 ? [`... ${a.length - 100} more item${a.length > 101 ? 's' : ''}`] : [])];
    const parts = v instanceof Map ? [...v].map(([a, b]) => `${inner(a)} => ${inner(b)}`) : v instanceof Set ? some([...v]) : list ? some([...v]) : [];
    for (const k of Reflect.ownKeys(v)) {
      const d = Object.getOwnPropertyDescriptor(v, k);
      if (!d?.enumerable || (list && typeof k === 'string' && /^\d+$/.test(k))) continue;
      parts.push(`${key(k)}: ${d.get ? (d.set ? '[Getter/Setter]' : '[Getter]') : inner(d.value)}`);
    }
    const [a, b] = list ? '[]' : '{}';
    if (!parts.length) return `${tag}${a}${b}`;
    const line = `${tag}${a} ${parts.join(', ')} ${b}`;
    const pad = '  '.repeat(depth);
    if ((line.length <= 72 && !line.includes('\n')) || (list && [...v].every((x) => typeof x === 'number'))) return line;
    return `${tag}${a}\n${parts.map((p) => `${pad}  ${p}`).join(',\n')}\n${pad}${b}`;
  };
  const format = (...a) => {
    if (typeof a[0] !== 'string' || a.length < 2) return a.map((x) => show(x, 0, true)).join(' ');
    let i = 1;
    const s = a[0].replace(/%[sdifjoOc%]/g, (m) => {
      if (m === '%%') return '%';
      if (i >= a.length) return m;
      const v = a[i++];
      return m === '%s' ? show(v, 1, true) : m === '%d' ? String(Number(v)) : m === '%i' ? String(parseInt(v, 10)) : m === '%f' ? String(parseFloat(v)) : m === '%j' ? JSON.stringify(v) : m === '%c' ? '' : show(v);
    });
    return [s, ...a.slice(i).map((x) => show(x, 0, true))].join(' ');
  };
  let indent = ''; const clocks = {}; const counts = {};
  const print = (k) => (...a) => say(k, `${format(...a).replace(/^/gm, indent)}\n`);
  const con = { log: print('out'), info: print('out'), debug: print('out'), error: print('err'), warn: print('err') };
  Object.assign(con, {
    dir: (v) => con.log(v),
    trace: (...a) => con.error('Trace:', ...a),
    assert: (ok, ...a) => { if (!ok) con.error(`Assertion failed${a.length ? ':' : ''}`, ...a); },
    group: (...a) => { if (a.length) con.log(...a); indent += '  '; },
    groupEnd: () => { indent = indent.slice(2); },
    count: (l = 'default') => con.log(`${l}: ${(counts[l] = (counts[l] || 0) + 1)}`),
    time: (l = 'default') => { clocks[l] = performance.now(); },
    timeEnd: (l = 'default') => { con.log(`${l}: ${(performance.now() - (clocks[l] ?? performance.now())).toFixed(3)}ms`); delete clocks[l]; },
    timeLog: (l = 'default', ...a) => con.log(`${l}: ${(performance.now() - (clocks[l] ?? performance.now())).toFixed(3)}ms`, ...a),
    table: (rows) => {
      if (!rows || typeof rows !== 'object') { con.log(rows); return; }
      const cols = [...new Set(Object.values(rows).flatMap((r) => (r && typeof r === 'object' ? Object.keys(r) : ['Values'])))];
      const lines = [['(index)', ...cols], ...Object.entries(rows).map(([k, r]) => [k, ...cols.map((c) => (r && typeof r === 'object' ? (c in r ? show(r[c], 1) : '') : c === 'Values' ? show(r, 1) : ''))])];
      const wide = lines[0].map((_x, i) => Math.max(...lines.map((l) => l[i].length)));
      con.log(lines.map((l) => l.map((x, i) => x.padEnd(wide[i])).join(' | ').trimEnd()).join('\n'));
    },
  });
  con.groupCollapsed = con.group; con.dirxml = con.log;
  const consoleLike = part('console', con);

  // ---- path, with / only
  const clean = (p) => { const abs = p.startsWith('/'); const o = []; for (const s of p.split('/')) { if (s === '..') { if (o.length && o.at(-1) !== '..') o.pop(); else if (!abs) o.push('..'); } else if (s && s !== '.') o.push(s); } return (abs ? '/' : '') + o.join('/') || (abs ? '/' : '.'); };
  const pathHas = {
    sep: '/', delimiter: ':', normalize: clean, isAbsolute: (p) => p.startsWith('/'),
    join: (...a) => clean(a.filter(Boolean).join('/') || '.'),
    resolve: (...a) => clean(a.reduce((x, y) => (y.startsWith('/') ? y : `${x}/${y}`), here)),
    dirname: (p) => { const q = p.replace(/\/+$/, ''); const i = q.lastIndexOf('/'); return i < 0 ? '.' : q.slice(0, i) || '/'; },
    basename: (p, e) => { const b = p.replace(/\/+$/, '').split('/').pop(); return e && b !== e && b.endsWith(e) ? b.slice(0, -e.length) : b; },
    extname: (p) => /[^/.][^/]*?(\.[^./]*)$/.exec(p.replace(/\/+$/, ''))?.[1] || '',
    relative: (a, b) => { const x = pathHas.resolve(a).split('/').filter(Boolean), y = pathHas.resolve(b).split('/').filter(Boolean); let i = 0; while (i < x.length && x[i] === y[i]) i++; return [...x.slice(i).map(() => '..'), ...y.slice(i)].join('/'); },
    parse: (p) => { const base = pathHas.basename(p), ext = pathHas.extname(p); return { root: p.startsWith('/') ? '/' : '', dir: p.includes('/') ? pathHas.dirname(p) : '', base, ext, name: ext ? base.slice(0, -ext.length) : base }; },
    format: (o) => `${o.dir ? `${o.dir}/` : o.root || ''}${o.base ?? `${o.name || ''}${o.ext || ''}`}`,
  };
  let here = clean(`${ROOT}/${cwd || ''}`);
  const pathLike = part('path', pathHas); pathHas.posix = pathLike;
  const full = (p) => { let s = p instanceof URL ? decodeURIComponent(p.pathname) : String(p); if (s.startsWith('file://')) s = decodeURIComponent(new URL(s).pathname); return pathHas.resolve(s); };

  // ---- Buffer
  const utf8 = new TextEncoder();
  class Buffer extends Uint8Array {
    static from(v, enc) {
      if (typeof v !== 'string') return new Buffer(v instanceof ArrayBuffer ? v : [...v]);
      if (enc === 'hex') return new Buffer((v.match(/../g) || []).map((h) => parseInt(h, 16)));
      if (enc === 'base64' || enc === 'base64url') return new Buffer([...atob(v.replace(/-/g, '+').replace(/_/g, '/'))].map((c) => c.charCodeAt(0)));
      if (enc === 'latin1' || enc === 'binary' || enc === 'ascii') return new Buffer([...v].map((c) => c.charCodeAt(0) & 255));
      return new Buffer(utf8.encode(v));
    }
    static alloc(n, fill = 0) { return new Buffer(n).fill(typeof fill === 'string' ? fill.charCodeAt(0) : fill); }
    static isBuffer(v) { return v instanceof Buffer; }
    static byteLength(v) { return typeof v === 'string' ? utf8.encode(v).length : v.byteLength; }
    static concat(list) { return Buffer.from(list.flatMap((b) => [...b])); }
    toString(enc) {
      const chars = () => Array.from(this, (c) => String.fromCharCode(c)).join('');
      return enc === 'hex' ? Array.from(this, (c) => c.toString(16).padStart(2, '0')).join('') : enc === 'base64' ? btoa(chars()) : enc === 'base64url' ? btoa(chars()).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
        : enc === 'latin1' || enc === 'binary' || enc === 'ascii' ? chars() : new TextDecoder('utf-8', { ignoreBOM: true }).decode(this);
    }
    toJSON() { return { type: 'Buffer', data: [...this] }; }
    equals(b) { return this.length === b.length && this.every((x, i) => x === b[i]); }
  }

  // ---- fs, on the list of files: what it writes is not kept
  const files = new Map(Object.entries(given).map(([k, v]) => [`${ROOT}/${k}`, v]));
  const notHanded = new Set(others.map((k) => `${ROOT}/${k}`));
  const dirs = new Set(['/', ROOT, '/tmp']); const touched = new Set();
  const isDir = (k) => dirs.has(k) || [...files.keys(), ...notHanded].some((f) => f.startsWith(`${k}/`));
  const fail = (code, words, call, p) => Object.assign(new Error(`${code}: ${words}, ${call} '${p}'`), { code, syscall: call, path: String(p) });
  const need = (p, call) => {
    const k = full(p);
    if (files.has(k)) return k;
    if (notHanded.has(k)) throw new Error(`${p} is in the project but was not handed to this run: only its text files are, up to 1 MB each.`);
    throw isDir(k) ? fail('EISDIR', 'illegal operation on a directory', call, p) : fail('ENOENT', 'no such file or directory', call, p);
  };
  const place = (p, call) => { const k = full(p); if (!isDir(pathHas.dirname(k))) throw fail('ENOENT', 'no such file or directory', call, p); if (isDir(k)) throw fail('EISDIR', 'illegal operation on a directory', call, p); touched.add(k); return k; };
  const enc = (o) => (typeof o === 'string' ? o : o?.encoding);
  const data = (v) => (typeof v === 'string' ? v : ArrayBuffer.isView(v) ? Buffer.from(new Uint8Array(v.buffer, v.byteOffset, v.byteLength)) : String(v));
  const text = (v) => (typeof v === 'string' ? v : v.toString());
  const stat = (p, o) => { const k = full(p); const f = files.has(k) || notHanded.has(k); if (!f && !isDir(k)) { if (o?.throwIfNoEntry === false) return undefined; throw fail('ENOENT', 'no such file or directory', 'stat', p); } return { size: files.has(k) ? Buffer.byteLength(files.get(k)) : 0, mtimeMs: 0, mtime: new Date(0), isFile: () => f, isDirectory: () => !f, isSymbolicLink: () => false }; };
  const sync = {
    readFileSync: (p, o) => { if (p === 0) return enc(o) ? '' : Buffer.from(''); const v = files.get(need(p, 'open')); return enc(o) ? (typeof v === 'string' && /^utf-?8$/i.test(enc(o)) ? v : Buffer.from(v).toString(enc(o))) : Buffer.from(v); },
    writeFileSync: (p, v, o) => { const k = place(p, 'open'); const add = (o?.flag || '').startsWith('a') && files.has(k); files.set(k, add ? text(files.get(k)) + text(data(v)) : data(v)); },
    appendFileSync: (p, v) => sync.writeFileSync(p, v, { flag: 'a' }),
    existsSync: (p) => { try { const k = full(p); return files.has(k) || notHanded.has(k) || isDir(k); } catch { return false; } },
    accessSync: (p) => { stat(p); },
    unlinkSync: (p) => { const k = need(p, 'unlink'); files.delete(k); touched.add(k); },
    rmSync: (p, o) => {
      const k = full(p);
      if (!sync.existsSync(p)) { if (o?.force) return; throw fail('ENOENT', 'no such file or directory', 'rm', p); }
      if (isDir(k) && !o?.recursive) throw fail('ERR_FS_EISDIR', 'Path is a directory', 'rm', p);
      for (const f of [...files.keys()]) if (f === k || f.startsWith(`${k}/`)) { files.delete(f); touched.add(f); }
      for (const d of [...dirs]) if (d !== ROOT && (d === k || d.startsWith(`${k}/`))) dirs.delete(d);
    },
    mkdirSync: (p, o) => {
      const k = full(p);
      if (!o?.recursive) { if (sync.existsSync(p)) throw fail('EEXIST', 'file already exists', 'mkdir', p); if (!isDir(pathHas.dirname(k))) throw fail('ENOENT', 'no such file or directory', 'mkdir', p); }
      for (let d = k; !dirs.has(d); d = pathHas.dirname(d)) dirs.add(d);
    },
    mkdtempSync: (p) => { const k = `${full(p)}${Math.random().toString(36).slice(2, 8)}`; sync.mkdirSync(k); return k; },
    readdirSync: (p, o) => {
      const k = full(p); if (!isDir(k)) throw fail(sync.existsSync(p) ? 'ENOTDIR' : 'ENOENT', 'no such file or directory', 'scandir', p);
      const from = k === '/' ? '/' : `${k}/`; const all = [...files.keys(), ...notHanded, ...dirs].filter((f) => f.startsWith(from) && f !== from).map((f) => f.slice(from.length));
      const names = [...new Set(all.flatMap((f) => (o?.recursive ? f.split('/').map((_x, i, a) => a.slice(0, i + 1).join('/')) : [f.split('/')[0]])))].sort();
      return o?.withFileTypes ? names.map((n) => { const s = stat(from + n); return { name: pathHas.basename(n), parentPath: pathHas.dirname(from + n), isFile: s.isFile, isDirectory: s.isDirectory, isSymbolicLink: s.isSymbolicLink }; }) : names;
    },
    statSync: stat, lstatSync: stat,
    copyFileSync: (a, b) => { files.set(place(b, 'copyfile'), files.get(need(a, 'copyfile'))); },
    renameSync: (a, b) => { const k = need(a, 'rename'); files.set(place(b, 'rename'), files.get(k)); files.delete(k); touched.add(k); },
    realpathSync: (p) => full(p),
  };
  const promises = {}; const fsHas = { ...sync, constants: { F_OK: 0, R_OK: 4, W_OK: 2 } };
  for (const [k, f] of Object.entries(sync)) {
    const n = k.slice(0, -4);
    promises[n] = async (...a) => f(...a);
    fsHas[n] = (...a) => { const cb = a.pop(); if (typeof cb !== 'function') throw new TypeError(`The "cb" argument of fs.${n} must be of type function`); timers.setImmediate(() => { let e = null, r; try { r = f(...a); } catch (x) { e = x; } if (n === 'exists') cb(r); else cb(e, r); }); };
  }
  const fsPromises = part('fs.promises', promises); fsHas.promises = fsPromises; const fsLike = part('fs', fsHas);

  // ---- deep equality, as assert has it
  const same = (a, b, strict, pairs = []) => {
    if (strict ? Object.is(a, b) : a == b || (a !== a && b !== b)) return true; // eslint-disable-line eqeqeq, no-self-compare
    if (typeof a !== 'object' || typeof b !== 'object' || !a || !b) return false;
    if (pairs.some(([x, y]) => x === a && y === b)) return true;
    pairs = [...pairs, [a, b]];
    if (strict && Object.getPrototypeOf(a) !== Object.getPrototypeOf(b)) return false;
    if (Array.isArray(a) !== Array.isArray(b)) return false;
    if (a instanceof Date && b instanceof Date) { if (+a !== +b) return false; } else if (a instanceof RegExp && b instanceof RegExp) { if (String(a) !== String(b) || a.lastIndex !== b.lastIndex) return false; }
    else if (a instanceof Error && b instanceof Error) { if (a.message !== b.message || a.name !== b.name) return false; }
    else if (a instanceof Map && b instanceof Map) { if (a.size !== b.size) return false; return [...a].every(([k, v]) => (b.has(k) ? same(v, b.get(k), strict, pairs) : [...b].some(([k2, v2]) => same(k, k2, strict, pairs) && same(v, v2, strict, pairs)))); }
    else if (a instanceof Set && b instanceof Set) { if (a.size !== b.size) return false; return [...a].every((v) => b.has(v) || [...b].some((x) => same(v, x, strict, pairs))); }
    else if (['Number', 'String', 'Boolean', 'BigInt'].includes(a.constructor?.name) && !Object.is(a.valueOf(), b.valueOf())) return false;
    const x = Object.keys(a), y = Object.keys(b);
    return x.length === y.length && (!Array.isArray(a) || a.length === b.length) && x.every((k) => Object.hasOwn(b, k) && same(a[k], b[k], strict, pairs));
  };

  // ---- assert
  class AssertionError extends Error { constructor(o) { super(o.message); Object.assign(this, { code: 'ERR_ASSERTION', actual: o.actual, expected: o.expected, operator: o.operator }); this.name = 'AssertionError'; } }
  const wrong = (own, words, actual, expected) => { if (own instanceof Error) throw own; throw new AssertionError({ message: own ?? words, actual, expected }); };
  const fits = (e, want, own) => {
    if (!want) return;
    if (want instanceof RegExp) { if (!want.test(String(e))) wrong(own, `The input did not match the regular expression ${want}. Input:\n\n${quote(String(e))}\n`, e, want); return; }
    if (typeof want === 'function') { if (want.prototype !== undefined && e instanceof want) return; if (want === Error || want.prototype instanceof Error) wrong(own, `The error is expected to be an instance of "${want.name}". Received ${e?.name ? `"${e.name}"` : show(e)}\n\nError message:\n\n${e?.message ?? show(e)}`, e, want); if (want.call({}, e) !== true) wrong(own, 'The validation function is expected to return "true". Received ' + show(e), e, want); return; }
    for (const k of new Set([...Object.keys(want), ...(want instanceof Error ? ['name', 'message'] : [])])) if (!(want[k] instanceof RegExp && typeof e?.[k] === 'string' ? want[k].test(e[k]) : same(e?.[k], want[k], true))) wrong(own, `Expected values to be strictly deep-equal:\n${k}: ${show(e?.[k])}\n\nshould equal\n\n${k}: ${show(want[k])}`, e, want);
  };
  const own = (w, m) => (typeof w === 'string' ? [null, w] : [w, m]);
  const strictly = (a, b) => (typeof a === 'object' && a && typeof b === 'object' && b ? `Expected values to be strictly equal but are not the same object:\n\n${show(a)}\n\n!==\n\n${show(b)}\n` : `Expected values to be strictly equal:\n\n${show(a)} !== ${show(b)}\n`);
  const assertHas = (v, m) => { if (!v) wrong(m, 'The expression evaluated to a falsy value', v, true); };
  const checks = {
    ok: assertHas, AssertionError,
    fail: (m) => wrong(m, 'Failed'),
    ifError: (e) => { if (e !== null && e !== undefined) wrong(null, `ifError got unwanted exception: ${e?.message ?? show(e)}`, e, null); },
    equal: (a, b, m) => { if (!(a == b || (a !== a && b !== b))) wrong(m, `${show(a)} == ${show(b)}`, a, b); }, // eslint-disable-line eqeqeq, no-self-compare
    notEqual: (a, b, m) => { if (a == b) wrong(m, `${show(a)} != ${show(b)}`, a, b); }, // eslint-disable-line eqeqeq
    strictEqual: (a, b, m) => { if (!Object.is(a, b)) wrong(m, strictly(a, b), a, b); },
    notStrictEqual: (a, b, m) => { if (Object.is(a, b)) wrong(m, `Expected "actual" to be strictly unequal to: ${show(b)}`, a, b); },
    deepEqual: (a, b, m) => { if (!same(a, b, false)) wrong(m, `Expected values to be loosely deep-equal:\n\n${show(a)}\n\nshould loosely deep-equal\n\n${show(b)}`, a, b); },
    notDeepEqual: (a, b, m) => { if (same(a, b, false)) wrong(m, `Expected "actual" not to be loosely deep-equal to: ${show(b)}`, a, b); },
    deepStrictEqual: (a, b, m) => { if (!same(a, b, true)) wrong(m, `Expected values to be strictly deep-equal:\n${show(a)}\n\nshould equal\n\n${show(b)}`, a, b); },
    notDeepStrictEqual: (a, b, m) => { if (same(a, b, true)) wrong(m, `Expected "actual" not to be strictly deep-equal to: ${show(b)}`, a, b); },
    match: (s, r, m) => { if (!r.test(s)) wrong(m, `The input did not match the regular expression ${r}. Input:\n\n${show(s)}\n`, s, r); },
    doesNotMatch: (s, r, m) => { if (r.test(s)) wrong(m, `The input was expected to not match the regular expression ${r}. Input:\n\n${show(s)}\n`, s, r); },
    throws: (f, w, m) => { const [want, words] = own(w, m); try { f(); } catch (e) { if (e instanceof Exit) throw e; fits(e, want, words); return; } wrong(words, `Missing expected exception${want?.name ? ` (${want.name})` : ''}.`, undefined, want); },
    doesNotThrow: (f, w, m) => { try { f(); } catch (e) { if (e instanceof Exit) throw e; wrong(own(w, m)[1], `Got unwanted exception.\nActual message: "${e?.message}"`, e); } },
    rejects: async (p, w, m) => { const [want, words] = own(w, m); try { await (typeof p === 'function' ? p() : p); } catch (e) { if (e instanceof Exit) throw e; fits(e, want, words); return; } wrong(words, `Missing expected rejection${want?.name ? ` (${want.name})` : ''}.`, undefined, want); },
    doesNotReject: async (p, w, m) => { try { await (typeof p === 'function' ? p() : p); } catch (e) { if (e instanceof Exit) throw e; wrong(own(w, m)[1], `Got unwanted rejection.\nActual message: "${e?.message}"`, e); } },
  };
  Object.assign(assertHas, checks); const assertLike = part('assert', assertHas);
  const strictHas = Object.assign((v, m) => assertHas(v, m), checks, { equal: checks.strictEqual, notEqual: checks.notStrictEqual, deepEqual: checks.deepStrictEqual, notDeepEqual: checks.notDeepStrictEqual });
  const strictLike = part('assert', strictHas); assertHas.strict = strictHas.strict = strictLike;

  // ---- time: what is still to come keeps the program going, as in Node
  const live = new Map(); let busy = 0; let wake = () => {}; let nextId = 1;
  class Timer { constructor(id) { this.id = id; } ref() { return this; } unref() { const t = live.get(this.id); if (t) t.idle = true; wake(); return this; } hasRef() { return !live.get(this.id)?.idle; } [Symbol.toPrimitive]() { return this.id; } }
  const later = (every, f, ms, a) => {
    if (typeof f !== 'function') throw new TypeError('The "callback" argument must be of type function');
    const id = nextId++; const wait = Math.max(1, Number(ms) || 1); moved++;
    const go = () => { if (!live.has(id)) return; if (!every) live.delete(id); guard(() => f(...a)); if (every && live.has(id)) live.get(id).real = real.setTimeout(go, wait); wake(); };
    live.set(id, { real: real.setTimeout(go, wait), idle: false }); return new Timer(id);
  };
  const stop = (t) => { const id = t instanceof Timer ? t.id : Number(t); real.clearTimeout(live.get(id)?.real); live.delete(id); wake(); };
  const timers = { setTimeout: (f, ms, ...a) => later(false, f, ms, a), setInterval: (f, ms, ...a) => later(true, f, ms, a), setImmediate: (f, ...a) => later(false, f, 0, a), clearTimeout: stop, clearInterval: stop, clearImmediate: stop };
  const timersPromises = part('timers/promises', { setTimeout: (ms, v) => new Promise((r) => timers.setTimeout(r, ms, v)), setImmediate: (v) => new Promise((r) => timers.setImmediate(r, v)) });
  const alive = () => busy > 0 || [...live.values()].some((t) => !t.idle);

  // ---- process, and an error nobody caught
  class Exit { constructor(code) { this.code = code; } }
  let code = null; let heard = {}; let single = true;
  const finish = (c) => { if (code !== null) return; code = c; for (const f of heard.exit || []) { try { f(code); } catch (e) { if (e instanceof Exit) code = e.code; } } if (single) end(); wake(); };
  const fatal = (e) => {
    if (e instanceof Exit || code !== null) return;
    if (heard.uncaughtException) { for (const f of heard.uncaughtException) f(e); return; }
    const words = e instanceof Error ? showError(e) : show(e);
    say('err', `Uncaught ${words}\n${hint(words)}`); finish(1);
  };
  const hint = (w) => (/\b(document|window|localStorage|HTMLElement|requestAnimationFrame|alert) is not defined/.test(w) ? 'A run has no page: test the parts that do not touch it; the Preview shows the page.\n' : /Failed to fetch|NetworkError|Failed to execute 'importScripts'/.test(w) ? 'A run has no network.\n' : '');
  const guard = (f) => { try { const r = f(); if (r && typeof r.then === 'function') r.then(null, fatal); return r; } catch (e) { fatal(e); return undefined; } };
  globalThis.addEventListener('unhandledrejection', (e) => { e.preventDefault(); fatal(e.reason); });
  globalThis.addEventListener('error', (e) => { e.preventDefault(); fatal(e.error ?? new Error(e.message)); });
  const listen = (e, f) => { (heard[e] ||= []).push(f); return proc; };
  const t0 = performance.now();
  const procHas = {
    argv: ['/node'], execArgv: [], env: {}, title: 'node', pid: 1, platform: 'linux', arch: 'x64', version: 'v24.0.0', versions: { node: '24.0.0' }, release: { name: 'node' }, exitCode: undefined,
    cwd: () => here, chdir: (d) => { const k = full(d); if (!isDir(k)) throw fail('ENOENT', 'no such file or directory', 'chdir', d); here = k; },
    exit: (c) => { const n = Number(c ?? procHas.exitCode ?? 0) || 0; finish(n); throw new Exit(n); },
    stdout: { write: (s) => { say('out', typeof s === 'string' ? s : text(data(s))); return true; }, isTTY: false, columns: 80, on() {}, once() {}, end() {} },
    stderr: { write: (s) => { say('err', typeof s === 'string' ? s : text(data(s))); return true; }, isTTY: false, columns: 80, on() {}, once() {}, end() {} },
    nextTick: (f, ...a) => { busy++; queueMicrotask(() => { busy--; guard(() => f(...a)); wake(); }); },
    on: listen, once: listen, addListener: listen, off: (e, f) => { heard[e] = (heard[e] || []).filter((x) => x !== f); if (!heard[e].length) delete heard[e]; return proc; }, emitWarning: (w) => con.warn(`Warning: ${w?.message ?? w}`),
    hrtime: Object.assign((p) => { const n = performance.now() - t0; const s = Math.floor(n / 1e3) - (p?.[0] || 0); return [s, Math.round((n % 1e3) * 1e6) - (p?.[1] || 0)]; }, { bigint: () => BigInt(Math.round((performance.now() - t0) * 1e6)) }),
    memoryUsage: () => ({ rss: 0, heapTotal: 0, heapUsed: 0, external: 0, arrayBuffers: 0 }), uptime: () => (performance.now() - t0) / 1e3,
  };
  procHas.removeListener = procHas.off; const proc = part('process', procHas);

  // ---- node:test: the tests one after the other, each with its hooks
  let root; let at; let results = { pass: 0, fail: 0, skipped: 0, todo: 0 }; let running = false;
  const suiteOf = (name, parent, opts = {}) => ({ name, parent, opts, tests: [], before: [], after: [], beforeEach: [], afterEach: [], error: null, suite: true });
  const freshTests = () => { root = suiteOf('', null); at = root; running = false; root.i = 0; root.begun = false; }; freshTests();
  const args = (a) => { let [name, opts, f] = a; if (typeof name === 'function') { f = name; name = f.name; opts = {}; } else if (typeof name === 'object' && name) { f = opts; opts = name; name = f?.name; } else if (typeof opts === 'function') { f = opts; opts = {}; } return [name || '<anonymous>', opts || {}, f]; };
  const calls = (f, t) => (f.length > 1 ? new Promise((ok, no) => f(t, (e) => (e ? no(e) : ok()))) : f(t));
  const bound = async (p, ms) => { if (!Number.isFinite(ms)) return p; let id; try { return await Promise.race([p, new Promise((_r, no) => { id = real.setTimeout(() => no(new Error(`test timed out after ${ms}ms`)), ms); })]); } finally { real.clearTimeout(id); } };
  const line = (deep, mark, name, t1, more = '') => say('out', `${'  '.repeat(deep)}${mark} ${name} (${(performance.now() - t1).toFixed(3)}ms)${more}\n`);
  const each = async (s, which, t) => { const chain = []; for (let x = s; x; x = x.parent) chain.push(x); if (which === 'beforeEach') chain.reverse(); for (const x of chain) for (const h of x[which]) await calls(h, t); };
  async function runTest(x, deep) {
    const t1 = performance.now(); const reason = (v) => (typeof v === 'string' ? ` # ${v}` : '');
    if (x.opts.skip || (!x.f && !x.opts.todo)) { results.skipped++; line(deep, '\uFE63', x.name, t1, ` # ${typeof x.opts.skip === 'string' ? x.opts.skip : 'SKIP'}`); return; }
    const inner = suiteOf(x.name, x.parent); let chain = Promise.resolve(); let bad = 0; let skipped = null; let todo = x.opts.todo; const notes = []; const ends = [];
    const t = part('t', { name: x.name, signal: new AbortController().signal, assert: assertLike, diagnostic: (m) => notes.push(m), skip: (m) => { skipped = m || true; }, todo: (m) => { todo = m || true; }, plan: () => {},
      before: (f) => { chain = chain.then(() => calls(f, t)); }, after: (f) => ends.push(f), beforeEach: (f) => inner.beforeEach.push(f), afterEach: (f) => inner.afterEach.push(f),
      test: (...a) => { const [name, opts, f] = args(a); if (!inner.open) { inner.open = true; say('out', `${'  '.repeat(deep)}\u25B6 ${x.name}\n`); } const p = chain.then(async () => { const was = results.fail; await runTest({ name, opts, f, parent: inner }, deep + 1); if (results.fail > was) bad++; }); chain = p; return p; } });
    let error = null;
    try { await each(x.parent, 'beforeEach', t); if (x.f) await bound((async () => { await calls(x.f, t); let c; do { c = chain; await c; } while (c !== chain); })(), x.opts.timeout); } catch (e) { if (e instanceof Exit) throw e; error = { e }; }
    try { for (const f of ends) await calls(f, t); await each(x.parent, 'afterEach', t); } catch (e) { if (e instanceof Exit) throw e; error ||= { e }; }
    if (!error && bad) error = { e: null };
    if (todo) { results.todo++; line(deep, error ? '\u26A0' : '\u2714', x.name, t1, ` # ${typeof todo === 'string' ? todo : 'TODO'}`); return; }
    if (skipped) { results.skipped++; line(deep, '\uFE63', x.name, t1, reason(skipped) || ' # SKIP'); return; }
    results[error ? 'fail' : 'pass']++;
    line(deep, error ? '\u2716' : '\u2714', x.name, t1);
    for (const n of notes) say('out', `${'  '.repeat(deep)}\u2139 ${n}\n`);
    if (error) say('out', `${(error.e ? show(error.e) : `${bad} subtest${bad > 1 ? 's' : ''} failed`).replace(/^/gm, '  '.repeat(deep + 1))}\n`);
  }
  async function runSuite(s, deep) {
    const t1 = performance.now(); if (deep >= 0) { say('out', `${'  '.repeat(deep)}\u25B6 ${s.name}\n`); if (s.opts.skip) { say('out', `${'  '.repeat(deep)}\uFE63 ${s.name} # SKIP\n`); return; } }
    const was = results.fail;
    try { await s.ready; if (s.error) throw s.error.e; for (const h of s.before) await calls(h, {}); for (const x of only(s.tests)) await (x.suite ? runSuite(x, deep + 1) : runTest(x, deep + 1)); for (const h of s.after) await calls(h, {}); } catch (e) { if (e instanceof Exit) throw e; results.fail++; say('out', `${'  '.repeat(deep + 1)}\u2716 ${s.name}\n${show(e).replace(/^/gm, '  '.repeat(deep + 2))}\n`); }
    line(deep, results.fail > was ? '\u2716' : '\u2714', s.name, t1);
  }
  const only = (list) => { const o = list.filter((x) => x.opts.only); return o.length ? o : list; };
  /** The tests of the file, started once its own code has gone by (a file may wait for one, then add more). */
  const kick = () => {
    if (running) return; running = true; busy++; const mine = root;
    real.setTimeout(async () => {
      try {
        if (!mine.begun) { mine.begun = true; for (const h of mine.before) await calls(h, {}); }
        const some = mine.tests.some((x) => x.opts.only);
        while (mine === root && code === null && mine.i < mine.tests.length) { const x = mine.tests[mine.i++]; if (!some || x.opts.only) await (x.suite ? runSuite(x, 0) : runTest(x, 0)); x.done?.(); }
      } catch (e) { fatal(e); } finally { if (mine === root) running = false; busy--; wake(); }
    }, 0);
  };
  const testAs = (more) => (...a) => { const [name, opts, f] = args(a); const x = { name, opts: { ...opts, ...more }, f, parent: at }; at.tests.push(x); if (at !== root) return Promise.resolve(); kick(); return new Promise((r) => { x.done = r; }); };
  const describeAs = (more) => (...a) => { const [name, opts, f] = args(a); const s = suiteOf(name, at, { ...opts, ...more }); at.tests.push(s); const was = at; at = s; try { const r = f?.(); if (r && typeof r.then === 'function') s.ready = r; } catch (e) { s.error = { e }; } finally { at = was; } kick(); return Promise.resolve(); };
  const flavours = (as) => Object.assign(as({}), { skip: as({ skip: true }), todo: as({ todo: true }), only: as({ only: true }) });
  const testHas = flavours(testAs); const describe = flavours(describeAs); const hook = (k) => (f) => { at[k].push(f); };
  Object.assign(testHas, { test: testHas, it: testHas, describe, suite: describe, before: hook('before'), after: hook('after'), beforeEach: hook('beforeEach'), afterEach: hook('afterEach') });
  const testLike = part('node:test', testHas);

  // ---- the other parts
  class EventEmitter {
    on(e, f) { ((this._events ||= {})[e] ||= []).push(f); return this; }
    prependListener(e, f) { ((this._events ||= {})[e] ||= []).unshift(f); return this; }
    once(e, f) { const g = (...a) => { this.off(e, g); f.apply(this, a); }; g.listener = f; return this.on(e, g); }
    off(e, f) { if (this._events?.[e]) this._events[e] = this._events[e].filter((x) => x !== f && x.listener !== f); return this; }
    removeAllListeners(e) { if (e === undefined) this._events = {}; else if (this._events) delete this._events[e]; return this; }
    emit(e, ...a) { const l = this._events?.[e] || []; if (e === 'error' && !l.length) throw a[0] instanceof Error ? a[0] : new Error(`Unhandled error. (${show(a[0])})`); for (const f of [...l]) f.apply(this, a); return l.length > 0; }
    listenerCount(e) { return this._events?.[e]?.length || 0; }
    listeners(e) { return (this._events?.[e] || []).map((f) => f.listener || f); }
    setMaxListeners() { return this; }
  }
  EventEmitter.prototype.addListener = EventEmitter.prototype.on; EventEmitter.prototype.removeListener = EventEmitter.prototype.off;
  Object.assign(EventEmitter, { EventEmitter, once: (em, e) => new Promise((ok, no) => { em.once(e, (...a) => ok(a)); if (e !== 'error') em.once('error', no); }) });
  const utilLike = part('util', { inspect: Object.assign((v) => show(v), { custom: Symbol.for('nodejs.util.inspect.custom') }), format, isDeepStrictEqual: (a, b) => same(a, b, true), promisify: (f) => (...a) => new Promise((ok, no) => f(...a, (e, v) => (e ? no(e) : ok(v)))), inherits: (a, b) => { Object.setPrototypeOf(a.prototype, b.prototype); Object.setPrototypeOf(a, b); }, TextEncoder, TextDecoder });
  const mods = {
    assert: assertLike, 'assert/strict': strictLike, test: testLike, fs: fsLike, 'fs/promises': fsPromises, path: pathLike, 'path/posix': pathLike, util: utilLike, events: EventEmitter, process: proc, console: consoleLike,
    timers: part('timers', { ...timers, promises: timersPromises }), 'timers/promises': timersPromises, perf_hooks: part('perf_hooks', { performance }), buffer: part('buffer', { Buffer, Blob, atob, btoa }),
    os: part('os', { EOL: '\n', platform: () => 'linux', type: () => 'Linux', arch: () => 'x64', tmpdir: () => '/tmp', homedir: () => '/home/run', cpus: () => [], hostname: () => 'run' }),
    url: part('url', { URL, URLSearchParams, fileURLToPath: (u) => full(u instanceof URL ? u : String(u)), pathToFileURL: (p) => new URL(`file://${encodeURI(full(p))}`) }),
    module: part('module', { createRequire: (from) => requireFrom(pathHas.dirname(full(from))), builtinModules: [] }),
  };
  const NODE_HAS = ['async_hooks', 'child_process', 'cluster', 'crypto', 'dgram', 'diagnostics_channel', 'dns', 'domain', 'http', 'http2', 'https', 'inspector', 'net', 'os', 'querystring', 'readline', 'repl', 'sqlite', 'stream', 'string_decoder', 'tls', 'tty', 'v8', 'vm', 'wasi', 'worker_threads', 'zlib', 'sea'];
  const noPart = (id) => { const b = id.replace(/^node:/, ''); const node = id.startsWith('node:') || NODE_HAS.includes(b.split('/')[0]); return Object.assign(new Error(node ? `node:${b} is not in this run: ${MISSING}.` : `Cannot find package '${id}': ${MISSING}.`), { code: 'MODULE_NOT_FOUND' }); };
  const builtin = (id) => { const b = id.replace(/^node:/, ''); return /^[./]|^file:/.test(id) ? null : Object.hasOwn(mods, b) ? b : (() => { throw noPart(id); })(); };

  // ---- require
  let cache = {}; let main = null;
  const find = (from, id) => {
    const b = id.startsWith('file:') ? full(id) : clean(id.startsWith('/') ? id : `${from}/${id}`);
    for (const e of ['', '.js', '.cjs', '.mjs', '.json', '/index.js', '/index.cjs']) if (files.has(b + e)) return b + e;
    if (notHanded.has(b)) need(b, 'open');
    throw Object.assign(new Error(`Cannot find module '${id}'${from ? `, asked from ${from}` : ''}`), { code: 'MODULE_NOT_FOUND' });
  };
  const requireFrom = (d) => { const r = (id) => { const b = builtin(String(id)); return b ? mods[b] : load(find(d, id)); }; r.resolve = (id) => (builtin(id) ? id : find(d, id)); r.cache = cache; r.main = main; return r; };
  const NAMES = ['exports', 'require', 'module', '__filename', '__dirname', 'process', 'global', 'console', 'Buffer', ...Object.keys(timers)];
  // eval and not new Function: that one adds two lines, and every line number of an error would be wrong.
  const compile = (source, k, dir) => {
    const s = source.replace(/^#!.*/, '');
    try { return (0, eval)(`(function (${NAMES.join(', ')}) {${dynamic(s, dir)}\n})\n//# sourceURL=${label(k)}`); } catch (e) { if (e instanceof SyntaxError) broken.set(e, s); throw e; }
  };
  const label = (k) => k.replace(`${ROOT}/`, '');
  const broken = new Map();
  /** Where a program that does not parse is wrong: the browser gives the line only to who starts it. So it starts, in a
   *  worker of its own, as the body of a function nobody calls. 0: it parses. */
  const lineOf = (body) => new Promise((ok) => {
    const w = new Worker(URL.createObjectURL(new Blob([`(async function(){${body}\n});postMessage(0)`], { type: 'text/javascript' })));
    const done = (n) => { w.terminate(); ok(n); }; w.onmessage = () => done(0); w.onerror = (e) => { e.preventDefault(); done(e.lineno || 0); };
  });
  /** A module as such a body: its imports blanked and `export` dropped, every line kept where it was (as studio.ts CHECK_JS). */
  const asBody = (source) => source.replace(/^[ \t]*(import|export)\b[^;]*?\bfrom\s*['"][^'"\n]*['"][^\n;]*;?/gm, (m) => m.replace(/[^\n]/g, ' ')).replace(/^[ \t]*import\s*['"][^'"\n]*['"][ \t]*;?/gm, '').replace(/\bimport\.meta\b/g, '({})').replace(/^([ \t]*)export\s+(default\s+)?/gm, (_m, a, d) => `${a}${d ? 'void ' : ''}`);
  const call = (f, m, d) => f(m.exports, requireFrom(d), m, m.filename, d, proc, globalThis, consoleLike, Buffer, ...Object.values(timers));
  const load = (k, isMain) => {
    if (cache[k]) return cache[k].exports;
    const m = { exports: {}, id: isMain ? '.' : k, filename: k, loaded: false, children: [], paths: [] }; if (isMain) main = m;
    if (isEsm(k)) throw new Error(`${label(k)} is an ES module (import / export): load it with import, not with require.`);
    cache[k] = m; const d = pathHas.dirname(k);
    try { if (k.endsWith('.json')) m.exports = JSON.parse(text(files.get(k))); else call(compile(text(files.get(k)), k, d), m, d); } catch (e) { delete cache[k]; if (e instanceof SyntaxError) e.file ||= label(k); throw e; }
    m.loaded = true; return m.exports;
  };

  // ---- import: each file becomes a blob, its imports pointed at the blobs of the files it asks for
  // ponytail: two files that import each other are refused, in a sentence; a real module loader would take them.
  let urls = {};
  const blob = (source) => URL.createObjectURL(new Blob([source], { type: 'text/javascript' }));
  const typeOf = (k) => { for (let d = pathHas.dirname(k); ; d = pathHas.dirname(d)) { const p = files.get(`${d === '/' ? '' : d}/package.json`); if (p !== undefined) { try { return JSON.parse(text(p)).type || ''; } catch { return ''; } } if (d === '/') return ''; } };
  const isEsm = (k) => k.endsWith('.mjs') || (k.endsWith('.js') && (typeOf(k) === 'module' || (typeOf(k) !== 'commonjs' && /^\s*(import\s*[\w*{'"]|export\s*(default|const|let|var|function|class|async|[{*]))/m.test(text(files.get(k))))));
  const names = (m) => Object.keys(m || {}).filter((x) => /^[A-Za-z_$][\w$]*$/.test(x) && x !== 'default' && !/^(break|case|catch|class|const|continue|debugger|delete|do|else|enum|export|extends|false|finally|for|function|if|import|in|instanceof|new|null|return|super|switch|this|throw|true|try|typeof|var|void|while|with|yield|let|static|await|implements|interface|package|private|protected|public|eval|arguments)$/.test(x));
  const wrap = (from, m) => blob(`const m = ${from}; export default m; ${names(m).map((x) => `export const ${x} = m.${x};`).join(' ')}`);
  const target = (d, id) => { const b = builtin(id); if (b) return (urls[`node:${b}`] ||= wrap(`lolRun.mods[${JSON.stringify(b)}]`, mods[b])); const f = find(d, id); return isEsm(f) ? esm(f) : (urls[f] ||= (() => { const m = load(f); return wrap(`lolRun.load(${JSON.stringify(f)})`, typeof m === 'object' || typeof m === 'function' ? m : {}); })()); };
  const dynamic = (s, d) => s.replace(/(^|[^.\w$])import\s*\(/g, (_m, a) => `${a}lolRun.import(${JSON.stringify(d)}, `);
  const esm = (k) => {
    if (urls[k] === 0) throw new Error(`${label(k)} and a file it imports import each other: a run cannot load that. Put what they share in a third file.`);
    if (urls[k]) return urls[k];
    urls[k] = 0; const d = pathHas.dirname(k);
    const s = dynamic(text(files.get(k)).replace(/^#!.*/, ''), d)
      .replace(/((?:^|[;\n])\s*(?:import|export)\b[^'"`;()]*?\bfrom\s*|(?:^|[;\n])\s*import\s*)(['"])([^'"\n]+)\2(\s*with\s*\{[^}]*\})?/g, (_m, a, _q, id) => `${a}${JSON.stringify(target(d, id))}`)
      .replaceAll('import.meta.url', JSON.stringify(`file://${encodeURI(k)}`)).replaceAll('import.meta.dirname', JSON.stringify(d)).replaceAll('import.meta.filename', JSON.stringify(k)).replaceAll('import.meta.main', String(k === procHas.argv[1]));
    return (urls[k] = blob(`${s}\n//# sourceURL=${label(k)}`));
  };
  globalThis.lolRun = { mods, load, import: async (d, id) => { busy++; try { return await bring(target(d, String(id))); } finally { busy--; wake(); } } };
  const bring = async (url) => {
    try { return await import(url); } catch (e) {
      if (!(e instanceof SyntaxError) || e.file) throw e;
      // The browser names neither the file nor the line: looked for among those it was given.
      for (const [k, u] of Object.entries(urls)) e.message = e.message.replaceAll(u, label(k));
      for (const k of Object.keys(urls)) if (files.has(k) && isEsm(k)) { const n = await lineOf(asBody(text(files.get(k)))); if (n) { e.file = label(k); e.line = n; break; } }
      throw e;
    }
  };
  const start = (k) => {
    if (!isEsm(k)) return load(k, true);
    busy++; return (async () => { try { await bring(esm(k)); } finally { busy--; wake(); } })();
  };

  // ---- the end: nothing left to wait for, process.exit, or an error nobody caught
  const wrote = () => [...touched].filter((k) => k.startsWith(`${ROOT}/`) && files.has(k)).map(label);
  const gone = () => [...touched].map(label).filter((k) => Object.hasOwn(given, k) && !files.has(`${ROOT}/${k}`));   // the project's, deleted or renamed
  let ended = false;
  const end = () => { if (ended) return; ended = true; post({ end: JSON.stringify({ code, pass: results.pass, fail: results.fail, wrote: wrote(), gone: gone() }) }); };
  const settle = async () => {
    while (code === null) {
      if (alive()) { await new Promise((r) => { wake = r; }); continue; }
      // What the browser does behind (a digest, a file made of bytes) is not counted: a last look before the end.
      const was = moved; await new Promise((r) => real.setTimeout(r, 40));
      if (!alive() && was === moved) break;
    }
    for (const t of live.values()) real.clearTimeout(t.real); live.clear();
  };
  const run = async (f) => {
    busy++;
    try { const r = f(); await r; } catch (e) {
      if (e instanceof SyntaxError) { const src = broken.get(e); const n = e.line || (src ? await lineOf(src) : 0); if (e.file || n) e.message += ` (${[e.file, n ? `line ${n}` : ''].filter(Boolean).join(', ')})`; e.stack = `${e.name}: ${e.message}`; }
      fatal(e);
    } finally { busy--; }
    await settle();
  };
  Object.assign(globalThis, { global: globalThis, process: proc, console: consoleLike, Buffer, ...timers });
  const flags = argv.filter((a) => a.startsWith('-')); const rest = argv.filter((a) => !a.startsWith('-')); const E = ['-e', '--eval'];
  const TEST_FILE = /(\.test|-test|_test)\.[cm]?js$|(^|\/)test-[^/]*\.[cm]?js$|(^|\/)test\.[cm]?js$|(^|\/)test\/.*\.[cm]?js$/;
  if (flags.includes('--test')) {
    // One file after the other, each as if alone: its own modules, its own tests, its own end.
    single = false; let worst = 0; const all = rest.length ? rest.map((f) => full(f)) : [...files.keys()].filter((k) => TEST_FILE.test(label(k))).sort();
    if (!all.length) { say('err', 'No test file here: a test file is named like count.test.js, or is in a folder named test.\n'); worst = 1; }
    for (const k of all) {
      code = null; heard = {}; cache = {}; urls = {}; main = null; procHas.exitCode = undefined; procHas.argv = ['/node', k]; freshTests();
      const was = { ...results }; const t1 = performance.now();
      await run(() => { need(k, 'open'); return start(k); });
      if (code === null) finish(results.fail > was.fail ? 1 : Number(procHas.exitCode ?? 0) || 0);
      if (results.pass === was.pass && results.fail === was.fail) { results[code ? 'fail' : 'pass']++; line(0, code ? '\u2716' : '\u2714', label(k), t1); }
      worst ||= code;
    }
    say('out', `\u2139 tests ${results.pass + results.fail + results.skipped + results.todo}\n\u2139 pass ${results.pass}\n\u2139 fail ${results.fail}\n${results.skipped ? `\u2139 skipped ${results.skipped}\n` : ''}${results.todo ? `\u2139 todo ${results.todo}\n` : ''}`);
    code = worst; end(); return;
  }
  await run(() => {
    if (flags.some((f) => f === '--check' || f === '-c')) { const k = need(rest[0], 'open'); if (!isEsm(k)) compile(text(files.get(k)), k, pathHas.dirname(k)); return undefined; }
    if (flags.some((f) => E.includes(f))) {
      const source = argv[argv.findIndex((a) => E.includes(a)) + 1];
      // Lines with import at their start are a module, as Node takes them.
      if (/^\s*import\s*[\w*{'"]/m.test(source) || (/\bawait\b/.test(source) && !/\brequire\s*\(/.test(source))) { const k = `${here}/[eval].mjs`; files.set(k, source); return start(k); }
      return call(compile(source, `${here}/[eval]`, here), { exports: {}, filename: '[eval]' }, here);
    }
    const k = find(here, String(rest[0]).startsWith('/') ? rest[0] : `./${rest[0]}`);
    procHas.argv = ['/node', k, ...argv.slice(argv.indexOf(rest[0]) + 1)];
    return start(k);
  });
  finish(results.fail ? 1 : Number(procHas.exitCode ?? 0) || 0);
};
