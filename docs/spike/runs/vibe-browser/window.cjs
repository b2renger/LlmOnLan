// VIBE_BROWSER_PLAN, the trial: our own hidden window with a few verbs, behind the walls of the page check that ships
// (shell/build/main/pageCheck.js: its session, its refusals, its policy). Started by tools-window.mjs, spoken to by its channel.
process.on('uncaughtException', (e) => { console.log('STOPPED', e && e.stack || e); process.exit(1); });
const path = require('path');
const { app, BrowserWindow, session } = require('electron');
app.disableHardwareAcceleration(); app.commandLine.appendSwitch('enable-unsafe-swiftshader');   // nothing on the graphics card
app.setPath('userData', path.join(process.env.TRIAL_OUT, 'electron'));
const { checkPage } = require(path.join(process.env.LOL_REPO, 'shell', 'build', 'main', 'pageCheck.js'));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const URL0 = process.env.TRIAL_URL, ORIGIN = new URL(URL0).origin;

// What the page's person can see and use, one line each, read in a world of its own (the page cannot change this code).
const READ = `(() => {
  const refs = globalThis.__refs || (globalThis.__refs = { n: 0, of: new WeakMap(), el: new Map() });
  const ref = (el) => { let r = refs.of.get(el); if (!r) { r = 'e' + (++refs.n); refs.of.set(el, r); refs.el.set(r, new WeakRef(el)); } return r; };
  const cut = (s, n = 120) => { s = String(s || '').replace(/\\s+/g, ' ').trim(); return s.length > n ? s.slice(0, n) + '…' : s; };
  const seen = (el) => el.checkVisibility({ visibilityProperty: true, opacityProperty: true }) && el.getClientRects().length > 0;
  const TAGS = { A: 'link', BUTTON: 'button', SELECT: 'choice', TEXTAREA: 'field', SUMMARY: 'button' };
  const kind = (el) => el.getAttribute('role') || (el.tagName === 'INPUT' ? ({ checkbox: 'checkbox', radio: 'radio', button: 'button', submit: 'button', range: 'slider' }[el.type] || 'field') : TAGS[el.tagName])
    || (el.isContentEditable && !(el.parentElement && el.parentElement.isContentEditable) ? 'field' : '')
    || (el.draggable && el.getAttribute('draggable') === 'true' || /^(grab|move)$/.test(getComputedStyle(el).cursor) && (!el.parentElement || !/^(grab|move)$/.test(getComputedStyle(el.parentElement).cursor)) ? 'movable' : '')
    || (getComputedStyle(el).cursor === 'pointer' && (!el.parentElement || getComputedStyle(el.parentElement).cursor !== 'pointer') ? 'clickable' : '');
  const USED = 'a[href],button,input,select,textarea,summary,canvas,[tabindex],[role=button],[draggable=true]';
  const name = (el) => cut(el.ariaLabel || (el.labels && [...el.labels].map((l) => l.innerText).join(' ')) || el.innerText || el.alt || el.title || el.placeholder);
  const out = [];
  const walk = (el, deep, inUse) => {
    if (/^(SCRIPT|STYLE|TEMPLATE|NOSCRIPT)$/.test(el.tagName) || (!seen(el) && getComputedStyle(el).display !== 'contents')) return;
    const pad = '  '.repeat(Math.min(deep, 6));
    const k = kind(el);
    const use = /^(link|button|choice|field|checkbox|radio|slider|clickable|movable|tab|menuitem|option|switch)$/.test(k) || el.tabIndex >= 0;
    if (use) {
      const st = [];
      if (el.disabled) st.push('disabled');
      if (el === document.activeElement) st.push('has the focus');
      if (k === 'checkbox' || k === 'radio') st.push(el.checked ? 'ticked' : 'not ticked');
      if (el.getAttribute('aria-pressed') === 'true') st.push('pressed');
      if (el.getAttribute('aria-expanded')) st.push(el.getAttribute('aria-expanded') === 'true' ? 'open' : 'closed');
      const v = (k === 'field' || k === 'slider') ? ' holds "' + cut(el.type === 'password' ? '•'.repeat(el.value.length) : el.value ?? el.innerText) + '"' : k === 'choice' ? ' holds "' + cut(el.selectedOptions && [...el.selectedOptions].map((o) => o.text).join(', ')) + '" of ' + cut([...el.options || []].map((o) => o.text).join(' | '), 200) : '';
      // A thing one presses or moves can hold others (a card with its own button, a strip one scrolls): they are said too.
      const holds = !/^(link|field|choice)$/.test(k) && el.tagName !== 'BUTTON' && el.querySelector(USED);
      out.push(pad + (k || 'element') + ' "' + cut(name(el), holds ? 40 : 120) + '" [' + ref(el) + ']' + v + (st.length ? ' (' + st.join(', ') + ')' : ''));
      if (!holds) return;
      deep++;
    }
    const box = el.getBoundingClientRect(), drawn = el.tagName === 'CANVAS' || el.tagName === 'svg' && box.width > 150 && box.height > 100;
    if (drawn || /^(VIDEO|IMG|IFRAME)$/.test(el.tagName)) { out.push(pad + (drawn ? 'drawing' : el.tagName.toLowerCase()) + ' "' + cut(el.ariaLabel || el.alt) + '"' + (drawn ? ' [' + ref(el) + ']' : '') + ' ' + Math.round(box.width) + ' × ' + Math.round(box.height)); return; }
    const head = /^H[1-6]$/.test(el.tagName) ? 'title ' : /^(NAV|MAIN|FORM|DIALOG|HEADER|FOOTER|UL|OL|TABLE)$/.test(el.tagName) ? el.tagName.toLowerCase() + ':' : '';
    const inner = !el.querySelector('a,button,input,select,textarea,canvas,video,img,iframe,summary,[tabindex],[role=button]') && ![...el.querySelectorAll('*')].some((x) => kind(x));
    if (inner) {
      const blocks = [...el.children].some((c) => !/^inline/.test(getComputedStyle(c).display));
      if (!blocks || head === 'title ') { const t = cut(el.innerText, 300); if (t) out.push(pad + head + '"' + t + '"'); return; }
    }
    if (head) out.push(pad + head);
    for (const n of el.childNodes) if (n.nodeType === 3 && cut(n.data)) out.push(pad + (head ? '  ' : '') + '"' + cut(n.data, 300) + '"');
    for (const c of el.children) walk(c, deep + (head ? 1 : 0));
    if (el.shadowRoot) for (const c of el.shadowRoot.children) walk(c, deep);
  };
  walk(document.querySelector('dialog:modal') || document.body, 0);
  const d = document.documentElement;
  return { title: document.title, lines: out, y: Math.round(scrollY), h: innerHeight, w: d.clientWidth, all: Math.max(d.scrollHeight, document.body.scrollHeight), wide: d.scrollWidth };
})()`;

/** A page's questions are answered yes, and said to who uses the window; a hidden window shows none (disableDialogs stays). */
const ASKS = `{ const say = (s) => console.info('[the page] ' + s); window.alert = (m) => say('says: "' + m + '"'); window.confirm = (m) => { say('asks: "' + m + '" and is answered yes'); return true; };
  window.prompt = (m, d) => { const a = d || 'Test'; say('asks for words: "' + m + '" and is given "' + a + '"'); return a; };
  addEventListener('invalid', (e) => setTimeout(() => e.defaultPrevented || say('is not sent; the browser shows at a field: "' + e.target.validationMessage + '"')), true);
  Element.prototype.requestFullscreen = async function () { say('asks for the full screen: this window has none to give, the person\\'s browser has'); }; }`;
/** For the judge only (TRIAL_SPEED=20): the page's clock goes that many times faster, so five minutes take fifteen seconds. */
const FASTER = (k) => `{ const D = Date, d0 = D.now(), perf = performance.now.bind(performance), p0 = perf(), now = () => d0 + (D.now() - d0) * ${k};
  window.Date = class extends D { constructor(...a) { if (a.length) super(...a); else super(now()); } static now() { return now(); } }; performance.now = () => p0 + (perf() - p0) * ${k};
  const st = setTimeout, si = setInterval, raf = requestAnimationFrame; window.setTimeout = (f, ms, ...a) => st(f, (ms || 0) / ${k}, ...a); window.setInterval = (f, ms, ...a) => si(f, (ms || 0) / ${k}, ...a);
  window.requestAnimationFrame = (f) => raf(() => f(performance.now())); }`;
let phone = false;
let dragged = null;   // what an HTML drag carries, once the browser has begun it
let wc = null, win = null, before = [], errors = [], left = [];
const cdp = (m, p) => wc.debugger.sendCommand(m, p);
const world = (code) => wc.executeJavaScriptInIsolatedWorld(77, [{ code }]);

async function size(width) {
    const w = width && width < 600 ? Math.max(320, Math.round(width)) : 1280, h = width && width < 600 ? 844 : 720;
    win.setContentSize(w, h);
    // A phone is a finger and a phone's layout, not only a narrow window: many pages show their buttons for a finger only (pointer: coarse), and a page that does not
    // say its width is drawn 980 wide and small there.
    phone = w < 600;
    await cdp('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: 1, mobile: phone });
    await cdp('Emulation.setTouchEmulationEnabled', { enabled: phone, maxTouchPoints: phone ? 5 : 1 });
}
async function open(q) {
    if (!win) {
        const OFF = process.env.TRIAL_OFFSCREEN !== '0';   // draw in memory, at a rate we set: steadier than the consumer below (steady 60 a second, a key held for half a second seen whole)
        class Hidden extends BrowserWindow { constructor(o) { super(OFF ? { ...o, fullscreenable: false, webPreferences: { ...o.webPreferences, offscreen: true } } : o); win = this; wc = this.webContents; if (OFF) { wc.setFrameRate(60); wc.startPainting(); } } }
        void checkPage(URL0, { electron: { BrowserWindow: Hidden, session }, settleMs: 2e9, capMs: 2e9 });
        while (!wc || wc.getURL().split('#')[0] !== URL0) await sleep(30);
        // The check refuses every move; here a page may go to another page of its own project (a form sent, a link).
        wc.removeAllListeners('will-navigate');
        wc.on('will-navigate', (e) => { if (new URL(e.url).origin !== ORIGIN) { e.preventDefault(); left.push('The page wanted to leave for ' + e.url.slice(0, 120) + ': refused.'); } });
        wc.on('will-prevent-unload', (e) => e.preventDefault());
        wc.on('console-message', (e) => {
            if (e.message.startsWith('[the page] ')) return void left.push('The page ' + e.message.slice(11, 311));
            if (e.level !== 'error' || /\/favicon\.ico$/.test(e.sourceId || '')) return;
            if (/ERR_BLOCKED_BY_CLIENT/.test(e.message)) { const l = 'Not loaded: ' + String(e.sourceId).slice(0, 120) + '. This window opens nothing outside the project; the person\'s browser would.'; return void (left.includes(l) || left.push(l)); }
            errors.push(e.message.slice(0, 300) + (/Failed to load resource/.test(e.message) ? ' ' + String(e.sourceId).replace(ORIGIN, '') : ''));
        });
        wc.session.on('will-download', (_e, item) => left.push('The page gave a file to save: "' + item.getFilename() + '". This window does not keep it.'));
        wc.debugger.on('message', (_e, m, p) => { if (m === 'Page.fileChooserOpened') left.push('The page asked for a file of the computer: this window has none to give.'); if (m === 'Input.dragIntercepted') dragged = p.data; });
        await cdp('Page.setInterceptFileChooserDialog', { enabled: true });   // or a real dialog opens on the screen
        await cdp('Input.setInterceptDrags', { enabled: true });              // or the system's own drag begins, with the real mouse
        await cdp('Page.addScriptToEvaluateOnNewDocument', { source: ASKS + (Number(process.env.TRIAL_SPEED) > 1 ? FASTER(Number(process.env.TRIAL_SPEED)) : '') });
        wc.on('render-process-gone', () => errors.push('the page ended'));
        await cdp('Emulation.setFocusEmulationEnabled', { enabled: true });
        // A window that is never shown draws about once a second (shell/test/chat-harness/run.js): something must take its frames.
        if (process.env.TRIAL_PUMP === '1') {
            wc.debugger.on('message', (_e, method, p) => { if (method === 'Page.screencastFrame') cdp('Page.screencastFrameAck', { sessionId: p.sessionId }).catch(() => {}); });
            await cdp('Page.startScreencast', { format: 'jpeg', quality: 10, maxWidth: 64, maxHeight: 64, everyNthFrame: 1 });
        }
    }
    await size(q.width);
    const at = new URL(String(q.page || '').replace(/^\/+/, '') || new URL(URL0).pathname, URL0);
    if (at.origin !== ORIGIN) throw new Error('only a page of this project');
    errors = []; left = []; before = [];
    // A page opened anew is a first visit, as in a browser of its own: nothing kept from the visit before.
    if (q.fresh !== false) await wc.session.clearStorageData();
    await wc.loadURL(at.href).catch((e) => errors.push('the page did not load: ' + e.message));
    await sleep(500);
    return say(true);
}
/** After every act: what is on the page, whole the first time, then only what changed. */
async function say(whole, first = '') {
    const s = await world(READ);
    const now = s.lines, old = before; before = now;
    const plus = now.filter((l) => !old.includes(l)), minus = old.filter((l) => !now.includes(l));
    const below = s.all - s.y - s.h, out = [];
    if (first) out.push(first);
    if (whole || plus.length > now.length / 2) out.push(`Page "${s.title}", ${s.w} × ${s.h}${below > 4 ? `, ${below} more pixels below` : ''}${s.wide > s.w + 2 ? `, wider than the window by ${s.wide - s.w}` : ''}:`, ...now);
    else if (plus.length || minus.length) out.push('Changed:', ...minus.map((l) => '- ' + l.trim()), ...plus.map((l) => '+ ' + l.trim()));
    else out.push('Nothing changed in the texts, the buttons and the fields of the page.');
    if (left.length) { out.push(...left); left = []; }
    if (errors.length) { out.push('Errors of the page: ' + [...new Set(errors)].join(' | ').slice(0, 1200)); errors = []; }
    const text = out.join('\n');
    return { text: text.length > 12000 ? text.slice(0, 12000) + '\n… (cut)' : text };
}
/** The middle of an element, brought into view, and what is really there. */
async function spot(ref) {
    if (!/^e\d+$/.test(String(ref))) throw new Error('give the element by its mark, like e4');
    const p = await world(`(() => { const r = globalThis.__refs && globalThis.__refs.el.get('${ref}'); const el = r && r.deref(); if (!el || !el.isConnected) return null;
      el.scrollIntoView({ block: 'center', inline: 'center', behavior: 'instant' }); const b = el.getBoundingClientRect(); const x = b.x + b.width / 2, y = b.y + b.height / 2;
      const top = document.elementFromPoint(x, y); const ok = top && (el === top || el.contains(top) || [...(el.labels || [])].some((l) => l.contains(top)) || (top.shadowRoot && top.shadowRoot.contains(el)));
      const v = visualViewport, k = 1;   // a phone draws a page that is too wide smaller; Chromium itself brings a finger's place to that scale (seen in window-test.cjs)
      return { x: (x - v.offsetLeft) * k, y: (y - v.offsetTop) * k, left: (b.x - v.offsetLeft) * k, top: (b.y - v.offsetTop) * k, k, colour: el.tagName === 'INPUT' && el.type === 'color', over: ok ? null : top ? '<' + top.tagName.toLowerCase() + '> "' + (top.innerText || '').replace(/\\s+/g, ' ').trim().slice(0, 60) + '"' : 'nothing (it is outside the window)', off: !!el.disabled }; })()`);
    if (!p) throw new Error(ref + ' is not on the page any more');
    return p;
}
const finger = (type, x, y) => cdp('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y }] });
async function press(x, y) {
    if (phone) { await finger('touchStart', x, y); await sleep(40); return void await finger('touchEnd'); }
    await cdp('Input.dispatchMouseEvent', { type: 'mouseMoved', x, y });
    await cdp('Input.dispatchMouseEvent', { type: 'mousePressed', x, y, button: 'left', clickCount: 1 });
    await cdp('Input.dispatchMouseEvent', { type: 'mouseReleased', x, y, button: 'left', clickCount: 1 });
}
const KEYS = { Enter: 13, Tab: 9, Escape: 27, Backspace: 8, Delete: 46, ArrowLeft: 37, ArrowUp: 38, ArrowRight: 39, ArrowDown: 40, Home: 36, End: 35, PageUp: 33, PageDown: 34, ' ': 32 };
async function key(k, ms) {
    if (k === 'Space') k = ' ';
    const one = [...k].length === 1;
    if (!one && !(k in KEYS)) throw new Error('that key is not known: use a letter, or ' + Object.keys(KEYS).map((x) => (x === ' ' ? 'Space' : x)).join(', '));
    const code = k === ' ' ? 'Space' : one ? (/[a-z]/i.test(k) ? 'Key' + k.toUpperCase() : /\d/.test(k) ? 'Digit' + k : '') : k;
    const e = { key: k, code, windowsVirtualKeyCode: KEYS[k] || k.toUpperCase().charCodeAt(0), ...(one ? { text: k } : k === 'Enter' ? { text: '\r' } : {}) };
    await cdp('Input.dispatchKeyEvent', { type: e.text ? 'keyDown' : 'rawKeyDown', ...e });
    await sleep(ms);
    await cdp('Input.dispatchKeyEvent', { type: 'keyUp', ...e, text: undefined });
}
const DO = {
    open,
    async click(q) {
        const p = await spot(q.on);
        if (p.colour) throw new Error('a colour field: give it a colour with type, like #ff8800');
        await press(p.x, p.y); await sleep(500);
        return say(false, p.over ? `Pressed there, but ${q.on} is covered: the press went to ${p.over}.` : p.off ? `${q.on} is disabled: the press did nothing.` : '');
    },
    async type(q) {
        const p = await spot(q.on);
        const choice = await world(`(() => { const el = globalThis.__refs.el.get('${q.on}').deref(); if (el.tagName === 'INPUT' && /^(color|range|date|time|month|week|datetime-local)$/.test(el.type)) { const was = el.value; el.focus(); el.value = ${JSON.stringify(String(q.text))}; if (el.value.toLowerCase() !== ${JSON.stringify(String(q.text).toLowerCase())} && el.type !== 'range') { el.value = was; return 3; } el.dispatchEvent(new Event('input', { bubbles: true })); el.dispatchEvent(new Event('change', { bubbles: true })); return 2; } if (el.tagName !== 'SELECT') return 0; const o = [...el.options].find((x) => x.text.trim() === ${JSON.stringify(String(q.text))}); if (!o) return 1; el.value = o.value; el.dispatchEvent(new Event('input', { bubbles: true })); el.dispatchEvent(new Event('change', { bubbles: true })); return 2; })()`);
        if (choice === 1) throw new Error('that is not one of its choices');
        if (choice === 3) throw new Error('the field does not take that: a colour is like #ff8800, a date like 2027-01-31, a time like 14:30');
        if (!choice) {
            await press(p.x, p.y);
            await world(`(() => { const a = document.activeElement; if (a && a.select) a.select(); else if (a && a.isContentEditable) getSelection().selectAllChildren(a); })()`);
            if (!String(q.text ?? '')) await key('Backspace', 30); else await cdp('Input.insertText', { text: String(q.text).slice(0, 4000) });
        }
        await sleep(300);
        return say(false, p.over ? `${q.on} is covered: the press went to ${p.over}, and the words with it.` : '');
    },
    async press(q) { await key(String(q.key || ''), Math.min(5000, Math.max(30, Number(q.hold || 0) * 1000))); await sleep(300); return say(false); },
    /** The mouse held down along a path: a drawing, a thing moved onto another. One point alone is a press there. */
    async drag(q) {
        const a = q.on ? await spot(q.on) : { left: 0, top: 0, k: 1 };
        let way = Array.isArray(q.path) ? q.path.map((p) => [a.left + Number(p[0]) * a.k, a.top + Number(p[1]) * a.k]) : [];
        if (q.to) {
            if (!q.on) throw new Error('say what is moved (on) as well as where (to)');
            const b = await world(`(() => { const r = globalThis.__refs.el.get('${String(q.to).replace(/\W/g, '')}'), el = r && r.deref(); if (!el || !el.isConnected) return null; const b = el.getBoundingClientRect(), v = visualViewport; return [b.x + b.width / 2 - v.offsetLeft, b.y + b.height / 2 - v.offsetTop]; })()`);
            if (!b) throw new Error(q.to + ' is not on the page any more');
            way = [...(way.length ? way : [[a.x, a.y]]), b];
        }
        if (!way.length || way.flat().some((n) => !Number.isFinite(n))) throw new Error('give the way: path, a list of points [x, y], or to, the mark of the place');
        const [w, h] = win.getContentSize(), out = way.find(([x, y]) => x < 0 || y < 0 || x > w || y > h);
        if (out) throw new Error(`a point of the way is outside the window (${w} × ${h}): scroll first`);
        if (way.length === 1) { await press(...way[0]); await sleep(400); return say(false); }
        if (phone) {
            await finger('touchStart', ...way[0]); await sleep(40);
            for (let i = 1; i < way.length; i++) { const [[x0, y0], [x1, y1]] = [way[i - 1], way[i]], n = Math.min(60, Math.max(5, Math.ceil(Math.hypot(x1 - x0, y1 - y0) / 10))); for (let j = 1; j <= n; j++) { await finger('touchMove', x0 + (x1 - x0) * j / n, y0 + (y1 - y0) * j / n); await sleep(12); } }
            await finger('touchEnd'); await sleep(500);
            return say(false);
        }
        const mouse = (type, x, y, buttons) => cdp('Input.dispatchMouseEvent', { type, x, y, button: type === 'mouseMoved' && !buttons ? 'none' : 'left', buttons, clickCount: type === 'mouseMoved' ? 0 : 1 });
        const carry = (type, x, y) => cdp('Input.dispatchDragEvent', { type, x, y, data: dragged });
        dragged = null; let html = false;
        await mouse('mouseMoved', ...way[0], 0); await mouse('mousePressed', ...way[0], 1); await sleep(40);
        for (let i = 1; i < way.length; i++) {
            const [[x0, y0], [x1, y1]] = [way[i - 1], way[i]], n = Math.min(60, Math.max(5, Math.ceil(Math.hypot(x1 - x0, y1 - y0) / 10)));
            for (let k = 1; k <= n; k++) {
                const x = x0 + (x1 - x0) * k / n, y = y0 + (y1 - y0) * k / n;
                if (dragged) { if (!html) { html = true; await carry('dragEnter', x, y); } await carry('dragOver', x, y); } else await mouse('mouseMoved', x, y, 1);
                await sleep(12);
            }
        }
        const end = way[way.length - 1];
        if (html) await carry('drop', ...end);
        await mouse('mouseReleased', ...end, 0);
        await sleep(500);
        return say(false, a.over && !q.path ? `${q.on} is covered: what was held is ${a.over}.` : '');
    },
    async scroll(q) { const w = win.getContentSize(); await cdp('Input.dispatchMouseEvent', { type: 'mouseWheel', x: w[0] / 2, y: w[1] / 2, deltaX: 0, deltaY: Number(q.by) || 0 }); await sleep(400); const s = await world('({ y: Math.round(scrollY), h: innerHeight, all: document.documentElement.scrollHeight })'); return say(false, `At ${s.y} of ${Math.max(0, s.all - s.h)}.`); },
    async read() { return say(true); },
    async wait(q) { await sleep(Math.min(30, Math.max(0, Number(q.seconds) || 1)) * 1000); return say(false); },
    async look() { const p = await cdp('Page.captureScreenshot', { format: 'png' }); return { text: 'The page as it is now.', png: p.data }; },
    async size(q) { await size(q.width); await sleep(500); return say(false); },   // the judge only: the window changes its size under the page, as when a phone is turned
    async probe(q) { return { text: JSON.stringify(await wc.executeJavaScript(q.code, true)) }; },   // the walls' test only: never given to the model
};
app.on('window-all-closed', () => {});
process.on('disconnect', () => app.exit(0));
app.whenReady().then(() => {
    process.on('message', async (m) => {
        let a;
        try { a = { ok: true, ...await DO[m.do](m.args || {}) }; } catch (e) { a = { ok: false, text: String(e && e.message || e) }; }
        process.send({ id: m.id, ...a });
    });
    process.send({ ready: true });
});
