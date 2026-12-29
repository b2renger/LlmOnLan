// Dependency-free unit tests for the renderer's pure helpers. Separate from
// e2e.js because that drives a real Electron app over CDP (and cannot run on a
// machine already running the client — single-instance lock), while these are
// the string-and-arithmetic decisions that actually get read by users, and they
// should be checkable in a second on any machine.
//
// Run: npm run test:unit

const assert = require('assert');
const fs = require('fs');
const path = require('path');

let passed = 0;
const tests = [];
const test = (name, fn) => tests.push({ name, fn });

// The helpers live in the renderer (no module system there), so extract them by
// name. If this throws, the anchors moved — fix them rather than deleting the test.
function rendererHelpers() {
    const src = fs.readFileSync(path.join(__dirname, '..', 'renderer', 'app.js'), 'utf8');
    const start = src.indexOf('function readCapacity');
    const end = src.indexOf('// ---- sidecar → webview + overlay ----');
    assert.ok(start > 0 && end > start, 'renderer capacity helpers moved — update the extraction anchors');
    const ctx = {};
    new Function('ctx', src.slice(start, end) + '; ctx.out = { readCapacity, capacityPill, capacityText, capacityTip, pillState };')(ctx);
    return ctx.out;
}

test('capacity: free SEATS lead, because they decide whether the next message is answered', () => {
    const { readCapacity, capacityPill, capacityText } = rendererHelpers();
    const c = readCapacity({ capacity: { slots: 2, seatsUsed: 1, clients: 3, seatIdleSec: 900 } });
    assert.equal(c.seatsKnown, true);
    assert.equal(c.free, 1);
    assert.equal(c.full, false);
    assert.equal(capacityPill(c), ' · 1/2 free');
    // 3 people connected but only 1 holding a seat: the card must show BOTH, or
    // "1 of 2 seats free" looks wrong to someone who knows 3 people are on it.
    assert.deepEqual(capacityText(c), ['1 of 2 seats free', '3 connected']);
});

test('capacity: a full farm says when a seat frees, not just that it is full', () => {
    const { readCapacity, capacityPill, capacityText } = rendererHelpers();
    const c = readCapacity({ capacity: { slots: 2, seatsUsed: 2, clients: 2, seatIdleSec: 900 } });
    assert.equal(c.full, true, 'drives the amber styling');
    assert.equal(capacityPill(c), ' · 0/2 free');
    // Without the "frees after" clause a busy farm reads as permanently shut.
    assert.match(capacityText(c)[0], /all 2 seats busy — one frees after 15 min idle/);
    // Presence equal to seats adds nothing — don't repeat it.
    assert.equal(capacityText(c).length, 1);
});

test('capacity: queued generations surface when the engine reports them', () => {
    const { readCapacity, capacityText } = rendererHelpers();
    const c = readCapacity({ capacity: { slots: 2, seatsUsed: 2, clients: 4, seatIdleSec: 900, queued: 2 } });
    assert.ok(capacityText(c).includes('2 waiting'));
});

test('capacity: the pill names the engine\'s queue, the one reason an Open WebUI user\'s first word is slow', () => {
    const { readCapacity, capacityPill, capacityTip } = rendererHelpers();
    // Seats free, but the engine queues past what the card serves (plan §13, decision 2).
    const c = readCapacity({ capacity: { slots: 50, seatsUsed: 31, clients: 31, seatIdleSec: 900, busy: 24, queued: 12 } });
    assert.equal(c.full, false, 'free seats: the next message is let in…');
    assert.equal(c.queued, 12, '…and waits at the engine, which is what turns the pill amber');
    assert.equal(capacityPill(c), ' · 19/50 free · 12 waiting');
    assert.equal(capacityTip(c), '12 messages are queued at the model. A new one waits its turn, so the first word of its reply may be slow.');
    assert.match(capacityTip(readCapacity({ capacity: { slots: 4, seatsUsed: 4, queued: 1, mine: true } })), /^1 message is queued at the model\. A new one waits its turn/);
    // No queue now, or a farm too old to say (no `queued`): exactly the old pill, and no tooltip of its own.
    for (const cap of [{ slots: 2, seatsUsed: 1, queued: 0 }, { slots: 2, seatsUsed: 1, queued: null }, { slots: 2, seatsUsed: 1 }]) {
        const q = readCapacity({ capacity: cap });
        assert.equal(q.queued, null);
        assert.equal(capacityPill(q), ' · 1/2 free');
        assert.equal(capacityTip(q), '');
    }
});

test('capacity: on a full farm the tooltip says a computer holding no seat is refused, not queued (and stays true for one that holds a seat on a farm too old to say)', () => {
    const { readCapacity, capacityTip } = rendererHelpers();
    const full = { slots: 50, seatsUsed: 50, seatIdleSec: 900, queued: 12 };
    const out = readCapacity({ capacity: full });
    assert.equal(out.mine, false, 'no `mine` (the beacon, an older farm) reads as no seat');
    assert.equal(capacityTip(out), 'Every seat is taken: a computer without one has its new message refused until one frees (about 15 min after its holder\'s last reply). 12 messages are queued at the model.');
    assert.equal(capacityTip(readCapacity({ capacity: { slots: 2, seatsUsed: 2, seatIdleSec: 600 } })),
        'Every seat is taken: a computer without one has its new message refused until one frees (about 10 min after its holder\'s last reply).');
    // This computer holds one of the seats: its next message is let in, then waits at the engine like any other.
    const mine = readCapacity({ capacity: { ...full, mine: true } });
    assert.equal(mine.mine, true);
    assert.equal(capacityTip(mine), '12 messages are queued at the model. A new one waits its turn, so the first word of its reply may be slow.');
    assert.equal(capacityTip(readCapacity({ capacity: { slots: 2, seatsUsed: 2, mine: true } })), '', 'a seat of its own and no queue: nothing to add');
});

test('pill: amber for a queue or a full farm, green otherwise; the tooltip gives way to an admin job, silence or a broken server', () => {
    const { readCapacity, pillState } = rendererHelpers();
    const farm = (cap, extra = {}) => ({ name: 'Studio', capacity: cap, ...extra });
    const state = (f) => pillState(readCapacity(f), f);
    const queued = state(farm({ slots: 50, seatsUsed: 31, queued: 12 }));
    assert.equal(queued.cls, 'busy', 'a queue at the engine turns the pill amber');
    assert.equal(queued.text, 'Studio · 19/50 free · 12 waiting');
    assert.match(queued.tip, /^12 messages are queued at the model\./);
    for (const q of [0, null]) {
        const s = state(farm({ slots: 50, seatsUsed: 31, queued: q }));
        assert.deepEqual(s, { cls: 'ready', text: 'Studio · 19/50 free', tip: '' }, `queued ${q}: green, no tooltip of its own`);
    }
    assert.equal(state(farm({ slots: 2, seatsUsed: 2 })).cls, 'busy', 'no free seat: amber');
    const cap = { slots: 2, seatsUsed: 2, seatIdleSec: 900, queued: 3 };
    assert.deepEqual(state(farm(cap, { busy: { label: 'Switching model' } })), { cls: 'busy', text: 'Studio · Switching model…', tip: '' });
    assert.deepEqual(state(farm(cap, { _stale: true })), { cls: 'busy', text: 'Studio · not responding…', tip: '' });
    assert.deepEqual(state(farm(cap, { healthy: false })), { cls: 'error', text: 'Studio · problem on the server', tip: '' });
});

test('capacity: farms older than the seat gate keep the old advisory wording', () => {
    const { readCapacity, capacityPill, capacityText } = rendererHelpers();
    // Pre-farm-v0.0.36: no seatsUsed. Those farms really do queue past `slots`,
    // so claiming "seats free" would be a promise the farm does not make.
    const c = readCapacity({ capacity: { slots: 2, clients: 1 } });
    assert.equal(c.seatsKnown, false);
    assert.equal(capacityPill(c), ' · 1/2');
    assert.deepEqual(capacityText(c), ['1 of 2 slots in use']);
    // Older still: no capacity block at all → GPU% is the only signal left.
    const ancient = readCapacity({ usage: { clients: 2, gpuUtil: 87 } });
    assert.equal(capacityPill(ancient), ' · 87% GPU');
    assert.deepEqual(capacityText(ancient), ['2 connected']);
    // And a farm reporting nothing must render nothing, not "undefined".
    const empty = readCapacity({});
    assert.equal(capacityPill(empty), '');
    assert.deepEqual(capacityText(empty), []);
});

test('capacity: singular/plural reads correctly on a one-seat farm', () => {
    const { readCapacity, capacityText } = rendererHelpers();
    const free = readCapacity({ capacity: { slots: 1, seatsUsed: 0, clients: 1, seatIdleSec: 600 } });
    assert.equal(capacityText(free)[0], '1 of 1 seat free');
    const full = readCapacity({ capacity: { slots: 1, seatsUsed: 1, clients: 1, seatIdleSec: 600 } });
    assert.match(capacityText(full)[0], /^all 1 seat busy — one frees after 10 min idle/);
});

// unseedWebSearch() and seedDateLine() run a script inside the Open WebUI webview. Run those same
// scripts against a fake Open WebUI whose settings write follows the real server's rule for `ui`:
// 0.11.4 patches it field by field (a null removes the key, models/users.py
// update_user_settings_by_id), 0.10.x replaces it whole. `ui: null` is a profile that never saved a
// setting: the real server reads it as `null`. `on` is what OWUI's chat reads:
// (settings.webSearch ?? false) === 'always'. `slow` answers each request on a later turn, as over
// HTTP, so two scripts can interleave; `onRead` is called as a settings read arrives.
const APP_JS = fs.readFileSync(path.join(__dirname, '..', 'renderer', 'app.js'), 'utf8');
// Read with LF line endings: a checkout or an editor that writes CRLF (Python's write_text on Windows did, DEVLOG
// 2026-11-26) would hide every function's closing `\n}\n` (plans ▸ Later ▸ Test hygiene, the CRLF fixture).
function functionIn(src, name) {
    const text = src.replace(/\r\n/g, '\n');
    const start = text.indexOf(`async function ${name}(`);
    const end = text.indexOf('\n}\n', start);
    assert.ok(start > 0 && end > start, `${name} moved — update the extraction anchors`);
    return text.slice(start, end + 2);
}
// One argument only: it is also used as `names.map(appFunction)`.
const appFunction = (name) => functionIn(APP_JS, name);

test('the function extractor reads a CRLF copy of app.js as the LF one', () => {
    const name = 'seedDateLine';
    assert.equal(functionIn(APP_JS.replace(/\r?\n/g, '\r\n'), name), appFunction(name));
});

// The page's sign-in, as app.js runs it (OWUI_COOKIE_PLAN): the headers' text and the probe, verbatim.
function appSignIn() {
    const a = APP_JS.indexOf('const OWUI_AUTH_HEADERS_JS = ');
    const b = APP_JS.indexOf('const probeOwuiAuth = ');
    const c = APP_JS.indexOf('\n', APP_JS.indexOf('})()`);', b));
    assert.ok(a > 0 && b > a && c > b, 'the sign-in text moved: update the extraction anchors');
    return `${APP_JS.slice(a, APP_JS.indexOf('\n', a))}\n${APP_JS.slice(b, c)}\n`;
}

// A fake Open WebUI page. Its sign-in: `token` in localStorage (up to 0.14.1) and/or a `cookie` the page's fetch sends
// by itself (0.14.0 sets one too; 0.14.2 and later keep the sign-in there only). A request with a token is answered when
// it is the page's valid token; one with no header when the cookie is there; anything else gets 401.
function fakeOwui(version, ui, { token = 't', tokenValid = true, cookie = false, readFails = false, readNotJson = false, writeOk = true, slow = false } = {}) {
    const clone = (o) => JSON.parse(JSON.stringify(o));
    const owui = { ui: clone(ui), writes: 0, onRead: null, cookie, sent: [] };
    const fetch = async (url, opts = {}) => {
        const auth = (opts.headers || {}).authorization;
        owui.sent.push(auth || null);
        const signedIn = auth ? auth === `Bearer ${token}` && tokenValid : owui.cookie;
        if (url === '/api/v1/users/user/settings' && !opts.method && owui.onRead) owui.onRead();
        if (slow) await new Promise(setImmediate);
        if (url === '/api/v1/auths/' && !opts.method) return { ok: signedIn, status: signedIn ? 200 : 401 };
        if (!signedIn) return { ok: false, status: 401, json: async () => ({ detail: 'Not authenticated' }) };
        if (url === '/api/v1/users/user/settings' && !opts.method) {
            if (readFails) return { ok: false, json: async () => ({ detail: 'Unauthorized' }) };
            if (readNotJson) return { ok: true, json: async () => { throw new SyntaxError("Unexpected token '<'"); } };
            return { ok: true, json: async () => (owui.ui === null ? null : { ui: clone(owui.ui) }) };
        }
        if (url === '/api/v1/users/user/settings/update' && opts.method === 'POST') {
            owui.writes++;
            if (!writeOk) return { ok: false };
            const sent = JSON.parse(opts.body).ui;
            if (version === '0.10') owui.ui = sent;
            else for (const [k, v] of Object.entries(sent)) { owui.ui = owui.ui || {}; if (v === null) delete owui.ui[k]; else owui.ui[k] = v; }
            return { ok: true };
        }
        throw new Error(`unexpected request ${opts.method || 'GET'} ${url}`);
    };
    const storage = token ? { token } : {};
    Object.defineProperty(storage, 'removeItem', { value: (k) => { delete storage[k]; } });
    const window = { localStorage: storage };
    owui.storage = storage;
    // An expression's value, as executeJavaScript gives; a statement (the token's removal) just runs.
    owui.page = { executeJavaScript: async (code) => new Function('window', 'fetch', /^\s*\(/.test(code) ? `return ${code}` : code)(window, fetch) };
    const extract = (name) => new Function('els', `const onOwui = () => true; ${appSignIn()} ${appFunction(name)}; return ${name};`)({ webview: owui.page });
    owui.run = extract('unseedWebSearch');
    owui.seedDate = extract('seedDateLine');
    owui.seedBlender = extract('seedBlenderToolServer');
    owui.selectApps = extract('selectAppsDoor');
    owui.on = () => ((owui.ui || {}).webSearch ?? false) === 'always';
    return owui;
}

for (const version of ['0.11', '0.10']) {
    test(`web search (OWUI ${version}): a fresh profile is left at Open WebUI's default, off, and never written`, async () => {
        for (const ui of [{}, { theme: 'dark' }, { webSearch: 'always', theme: 'dark' }]) {
            const owui = fakeOwui(version, ui);
            assert.equal(await owui.run(), 'already');
            assert.equal(owui.writes, 0, 'nothing LOL seeded: no write, even when the person chose always');
            assert.deepEqual(owui.ui, ui);
        }
    });

    test(`web search (OWUI ${version}): a profile LOL switched on is switched off once, the rest of its settings kept`, async () => {
        const owui = fakeOwui(version, { webSearch: 'always', lolWebSearchSeeded: true, theme: 'dark', tools: ['direct_server:0'] });
        assert.equal(owui.on(), true);
        assert.equal(await owui.run(), 'set', 'wrote: the caller reloads the webview');
        assert.equal(owui.on(), false);
        assert.equal(owui.ui.lolWebSearchUnseeded, true);
        assert.equal(owui.ui.theme, 'dark');
        assert.deepEqual(owui.ui.tools, ['direct_server:0']);
        assert.equal(await owui.run(), 'already', 'the second run does nothing');
        assert.equal(owui.writes, 1);
        // The person turns it back on in Open WebUI's settings: the marker keeps us out.
        owui.ui.webSearch = 'always';
        assert.equal(await owui.run(), 'already');
        assert.equal(owui.on(), true);
    });

    test(`web search (OWUI ${version}): a profile LOL seeded that the person turned off keeps their choice`, async () => {
        // OWUI's own Interface toggle stores off as null on 0.10; 0.11 removes the key instead.
        const offByPerson = version === '0.10' ? { webSearch: null, lolWebSearchSeeded: true } : { lolWebSearchSeeded: true };
        for (const ui of [offByPerson, { lolWebSearchSeeded: true, theme: 'light' }]) {
            const owui = fakeOwui(version, ui);
            assert.equal(await owui.run(), 'set', 'only the marker is written');
            assert.equal(owui.on(), false);
            assert.equal(owui.ui.lolWebSearchUnseeded, true);
            assert.deepEqual({ ...owui.ui, lolWebSearchUnseeded: undefined }, { ...ui, lolWebSearchUnseeded: undefined });
            // Later they pick 'always' themselves: never switched back.
            owui.ui.webSearch = 'always';
            assert.equal(await owui.run(), 'already');
            assert.equal(owui.on(), true);
            assert.equal(owui.writes, 1);
        }
    });
}

test('web search: not signed in, a failed read or a refused write changes nothing and reloads nothing', async () => {
    const seeded = { webSearch: 'always', lolWebSearchSeeded: true, theme: 'dark' };
    // No token and no cookie: since 0.14.2 a missing token is normal (OWUI_COOKIE_PLAN), so the read is sent and Open
    // WebUI refuses it; like a failed read, nothing is written.
    const noToken = fakeOwui('0.10', seeded, { token: null });
    assert.equal(await noToken.run(), 'already');
    // A failed read must not write: on 0.10 our `ui` would replace the person's whole settings.
    const readFails = fakeOwui('0.10', seeded, { readFails: true });
    assert.equal(await readFails.run(), 'already');
    const writeRefused = fakeOwui('0.11', seeded, { writeOk: false });
    assert.equal(await writeRefused.run(), 'na', 'not "set": no reload, and the next session tries again');
    for (const o of [noToken, readFails, writeRefused]) assert.deepEqual(o.ui, seeded);
    assert.equal(noToken.writes + readFails.writes, 0);
});

// The date line goes into the person's own system prompt (Settings ▸ General ▸ System Prompt).
// Emptying it there removes the key on both versions: 0.11 sends `system: null`, 0.10 `undefined`,
// which JSON drops before the whole `ui` is replaced.
const DATE_LINE = 'Today is {{CURRENT_WEEKDAY}} {{CURRENT_DATE}}.';

for (const version of ['0.11', '0.10']) {
    test(`date line (OWUI ${version}): an empty system prompt gets the date line once, the rest of the settings kept`, async () => {
        for (const ui of [null, {}, { system: '' }, { theme: 'dark', tools: ['direct_server:0'] }]) {
            const owui = fakeOwui(version, ui);
            assert.equal(await owui.seedDate(), 'set', 'wrote: the caller reloads the webview');
            assert.equal(owui.ui.system, DATE_LINE, 'the variables stay for Open WebUI to fill at each message');
            assert.equal(owui.ui.lolDateLineSeeded, true);
            assert.deepEqual({ ...owui.ui, system: undefined, lolDateLineSeeded: undefined }, { ...ui, system: undefined, lolDateLineSeeded: undefined });
            assert.equal(await owui.seedDate(), 'already', 'the second run does nothing');
            assert.equal(owui.writes, 1);
        }
    });

    test(`date line (OWUI ${version}): a system prompt the person wrote is never touched, even once they empty it`, async () => {
        const owui = fakeOwui(version, { system: 'Answer in French.', theme: 'dark' });
        assert.equal(await owui.seedDate(), 'set', 'only the marker is written');
        assert.deepEqual(owui.ui, { system: 'Answer in French.', theme: 'dark', lolDateLineSeeded: true });
        delete owui.ui.system; // the person empties it later
        assert.equal(await owui.seedDate(), 'already');
        assert.equal(owui.ui.system, undefined);
        assert.equal(owui.writes, 1);
    });

    test(`date line (OWUI ${version}): a person who empties or edits the date line keeps their choice`, async () => {
        const owui = fakeOwui(version, { theme: 'dark' });
        assert.equal(await owui.seedDate(), 'set');
        delete owui.ui.system;
        assert.equal(await owui.seedDate(), 'already', 'emptied: not seeded again');
        assert.equal(owui.ui.system, undefined);
        owui.ui.system = `${DATE_LINE} Keep answers short.`;
        assert.equal(await owui.seedDate(), 'already');
        assert.equal(owui.ui.system, `${DATE_LINE} Keep answers short.`);
        assert.equal(owui.writes, 1);
    });

    test(`date line (OWUI ${version}): a profile already seeded is not written`, async () => {
        const owui = fakeOwui(version, { lolDateLineSeeded: true, theme: 'dark' });
        assert.equal(await owui.seedDate(), 'already');
        assert.equal(owui.writes, 0);
        assert.equal(owui.ui.system, undefined);
    });

    test(`web search + date line (OWUI ${version}): one after the other, each keeps what the other wrote`, async () => {
        const owui = fakeOwui(version, { webSearch: 'always', lolWebSearchSeeded: true, theme: 'dark' });
        assert.equal(await owui.run(), 'set');
        assert.equal(await owui.seedDate(), 'set');
        assert.equal(owui.on(), false);
        assert.equal(owui.ui.lolWebSearchUnseeded, true);
        assert.equal(owui.ui.system, DATE_LINE);
        assert.equal(owui.ui.lolDateLineSeeded, true);
        assert.equal(owui.ui.theme, 'dark');
    });
}

test('date line: no token, a failed read, a read that is not JSON or a refused write changes nothing and reloads nothing', async () => {
    const fresh = { theme: 'dark' };
    const noToken = fakeOwui('0.10', fresh, { token: null });
    assert.equal(await noToken.seedDate(), 'na');
    // A failed read must not write: it would look like an empty prompt, and on 0.10 our `ui`
    // would replace the person's whole settings.
    const readFails = fakeOwui('0.10', fresh, { readFails: true });
    assert.equal(await readFails.seedDate(), 'na');
    const readNotJson = fakeOwui('0.10', fresh, { readNotJson: true });
    assert.equal(await readNotJson.seedDate(), 'na');
    const writeRefused = fakeOwui('0.11', fresh, { writeOk: false });
    assert.equal(await writeRefused.seedDate(), 'na', 'not "set": no reload, and the next session tries again');
    for (const o of [noToken, readFails, readNotJson, writeRefused]) assert.deepEqual(o.ui, fresh);
    assert.equal(noToken.writes + readFails.writes + readNotJson.writes, 0);
});

// ensureAuthenticated() runs those scripts on the webview's first authed load, and maybeSeedBlender()
// writes the Blender tool server, also on the Blender helper's 'ready' push. Slice them out of app.js
// with the state they share and run them on the fake Open WebUI's page; `fakes` replaces any of the
// functions by name. A reload only counts: the test runs the load after it (did-finish-load).
function fakeShell(owui, { blender = { url: 'http://127.0.0.1:8000', apiKey: 'k' }, state = null, apps = false, fakes = {} } = {}) {
    const stateStart = APP_JS.indexOf('let webviewAuthed');
    const stateEnd = APP_JS.indexOf('\n', APP_JS.indexOf('let blenderSeeded'));
    assert.ok(stateStart > 0 && stateEnd > stateStart, 'the webview auth state moved — update the extraction anchors');
    const names = ['unseedWebSearch', 'seedDateLine', 'selectAppsDoor', 'seedBlenderToolServer', 'maybeSeedBlender', 'ensureAuthenticated'].filter((n) => !fakes[n]);
    const sh = { reloads: 0, renders: 0 };
    const els = { webview: { ...owui.page, reload: () => { sh.reloads++; } } };
    const window = { lol: { getAppsSelected: async () => apps, getBlenderConnection: async () => (typeof blender === 'function' ? blender() : blender), ...(state ? { getBlenderState: async () => state } : {}) } };
    const scope = new Function('els', 'window', 'renderSidecar', ...Object.keys(fakes),
        `const onOwui = () => true;\n${appSignIn()}${APP_JS.slice(stateStart, stateEnd)}\n${names.map(appFunction).join('\n')}\nreturn { ensureAuthenticated, maybeSeedBlender };`);
    return Object.assign(sh, scope(els, window, () => { sh.renders++; }, ...Object.values(fakes)));
}

// APPS_DOOR_PLAN: "Apps on this computer" in new chats' selection, written when what is wanted changes and never else.
for (const version of ['0.11', '0.10']) {
    test(`the apps' tool (OWUI ${version}): selected for new chats once, beside what is there; a person's own choice is kept`, async () => {
        const owui = fakeOwui(version, { tools: ['server:lol-blender'], theme: 'dark' });
        assert.equal(await owui.selectApps(false), 'already', 'no app here: nothing is written');
        assert.equal(owui.writes, 0);
        assert.equal(await owui.selectApps(true), 'set');
        assert.deepEqual([owui.ui.tools, owui.ui.theme], [['server:lol-blender', 'server:mcp:lol-apps'], 'dark']);
        assert.equal(await owui.selectApps(true), 'already');
        owui.ui.tools = ['server:lol-blender'];          // the person took it out of new chats
        assert.equal(await owui.selectApps(true), 'already');
        assert.deepEqual(owui.ui.tools, ['server:lol-blender']);
        owui.ui.tools = ['server:mcp:lol-apps', 'x'];
        assert.equal(await owui.selectApps(false), 'set', 'Preferences\' switch off: out of new chats');
        assert.deepEqual(owui.ui.tools, ['x']);
        assert.equal(await owui.selectApps(false), 'already');
    });
}

test('the apps\' tool and the first load: one reload with the other fixes, no write when Open WebUI cannot be read', async () => {
    const owui = fakeOwui('0.11', {}, { slow: true });
    const sh = fakeShell(owui, { apps: true, blender: null });
    await sh.ensureAuthenticated();
    assert.deepEqual([sh.reloads, owui.ui.tools, owui.ui.lolDateLineSeeded], [1, ['server:mcp:lol-apps'], true]);
    await sh.ensureAuthenticated();
    assert.deepEqual([sh.reloads, sh.renders, owui.writes], [1, 1, 2]);
    const broken = fakeOwui('0.11', { tools: ['x'] }, { readNotJson: true });
    assert.equal(await broken.selectApps(true), 'na');
    assert.equal(broken.writes, 0);
});

test('first authed load: web search, then the date line, then one reload if either wrote', async () => {
    for (const ws of ['set', 'already', 'na']) for (const dl of ['set', 'already', 'na']) {
        const calls = [];
        const fix = (name, res) => async () => { calls.push(`${name}…`); await new Promise(setImmediate); calls.push(`${name} ${res}`); return res; };
        const sh = fakeShell(fakeOwui('0.11', {}), { fakes: {
            unseedWebSearch: fix('web search', ws), seedDateLine: fix('date line', dl),
            maybeSeedBlender: async () => { calls.push('blender'); return false; },
        } });
        const wrote = ws === 'set' || dl === 'set';
        await sh.ensureAuthenticated();
        assert.deepEqual(calls, ['web search…', `web search ${ws}`, 'date line…', `date line ${dl}`, ...(wrote ? [] : ['blender'])], `${ws} + ${dl}`);
        // A reload keeps the overlay up until its own load: the page then has the new settings.
        assert.deepEqual([sh.reloads, sh.renders], wrote ? [1, 0] : [0, 1], `${ws} + ${dl}`);
        calls.length = 0;
        await sh.ensureAuthenticated(); // the next load: the fixes ran once this session
        assert.deepEqual(calls, ['blender']);
        assert.deepEqual([sh.reloads, sh.renders], wrote ? [1, 1] : [0, 2]);
    }
});

for (const version of ['0.11', '0.10']) {
    test(`first authed load (OWUI ${version}): the Blender helper ready during the fixes waits for them, and no write is lost`, async () => {
        const fixesWrite = { webSearch: 'always', lolWebSearchSeeded: true, theme: 'dark' };
        const fixesDone = { lolWebSearchSeeded: true, lolWebSearchUnseeded: true, system: 'Answer in French.', lolDateLineSeeded: true, theme: 'dark' };
        for (const ui of [fixesWrite, fixesDone]) {
            const owui = fakeOwui(version, ui, { slow: true });
            const sh = fakeShell(owui);
            let push;
            owui.onRead = () => { owui.onRead = null; push = sh.maybeSeedBlender(); }; // the 'ready' push lands mid-read
            await sh.ensureAuthenticated();
            assert.equal(await push, false, 'the push wrote nothing');
            for (let load = 0; load < 3 && !sh.renders; load++) await sh.ensureAuthenticated(); // each reload's load
            assert.equal(sh.renders, 1, 'the overlay lifts');
            assert.equal(owui.on(), false, 'web search stays off');
            assert.equal(owui.ui.lolWebSearchUnseeded, true);
            assert.equal(owui.ui.system, ui.system || DATE_LINE);
            assert.equal(owui.ui.lolDateLineSeeded, true);
            assert.equal(owui.ui.toolServers, undefined, "not a person's own tool server (0.13.4 dropped those): the env carries it");
            assert.deepEqual(owui.ui.tools, ['server:lol-blender'], 'selected for new chats');
            assert.equal(owui.ui.theme, 'dark');
            assert.equal(owui.writes, ui === fixesWrite ? 3 : 1, 'the fixes, then Blender');
        }
    });
}

// BLENDER_TOOLS_ENV_PLAN (2026-11-27): Blender's mcpo reaches Open WebUI by env (TOOL_SERVER_CONNECTIONS, listed as
// 'server:lol-blender'); the renderer only selects it for new chats in the person's ui.tools, and removes once what an
// older client wrote: its entry among the person's own tool servers and that entry's 'direct_server:<idx>'.
for (const version of ['0.11', '0.10']) {
    test(`Blender tools (OWUI ${version}): selected for new chats once; an older client's own tool server and its selection removed`, async () => {
        const old = { theme: 'dark', toolServers: [
            { url: 'http://127.0.0.1:9000', config: { enable: false }, info: { id: 'off-one' } },
            { url: 'http://127.0.0.1:8765', config: { enable: true }, info: { id: 'lol-blender' } },
            { url: 'http://127.0.0.1:9100', config: { enable: true }, info: { id: 'theirs' } }],
        tools: ['direct_server:0', 'direct_server:1', 'some-tool'] };
        const owui = fakeOwui(version, old);
        assert.equal(await owui.seedBlender(), 'set');
        assert.deepEqual(owui.ui.toolServers.map((c) => c.info.id), ['off-one', 'theirs'], 'only ours removed');
        assert.deepEqual(owui.ui.tools, ['direct_server:0', 'some-tool', 'server:lol-blender'], 'our direct_server:0 dropped, theirs (1) is 0 now');
        assert.equal(owui.ui.theme, 'dark');
        assert.equal(await owui.seedBlender(), 'already', 'idempotent');
        assert.equal(owui.writes, 1);
        assert.equal(await owui.seedBlender(false), 'removed', 'the switch off');
        assert.deepEqual(owui.ui.tools, ['direct_server:0', 'some-tool']);
        assert.equal(await owui.seedBlender(false), 'already');
        assert.equal(owui.writes, 2);
        const fresh = fakeOwui(version, null);
        assert.equal(await fresh.seedBlender(), 'set', 'a profile with no settings yet');
        assert.deepEqual(fresh.ui.tools, ['server:lol-blender']);
    });
}

test('Blender tools off: a selection left from before the restart is taken out once, with one reload (the switch restarts Open WebUI)', async () => {
    const owui = fakeOwui('0.11', { theme: 'dark', lolWebSearchSeeded: true, lolWebSearchUnseeded: true, lolDateLineSeeded: true, system: 'x', tools: ['server:lol-blender', 'some-tool'] });
    const sh = fakeShell(owui, { blender: null, state: { enabled: false } });
    await sh.ensureAuthenticated();
    assert.deepEqual(owui.ui.tools, ['some-tool']);
    assert.deepEqual([owui.writes, sh.reloads], [1, 1], 'one write, one reload');
    await sh.ensureAuthenticated();   // the load after it
    assert.deepEqual([owui.writes, sh.reloads], [1, 1], 'once a session');
    const on = fakeOwui('0.11', { lolWebSearchSeeded: true, lolWebSearchUnseeded: true, lolDateLineSeeded: true, system: 'x', tools: ['server:lol-blender'] });
    const starting = fakeShell(on, { blender: null, state: { enabled: true } });
    await starting.ensureAuthenticated();
    assert.deepEqual([on.ui.tools, on.writes], [['server:lol-blender'], 0], 'on, mcpo still starting: left as it is');
});

test('Blender tools on: a write that lands while Open WebUI restarts is tried again at the next load (night n° 18, the dev client)', async () => {
    const owui = fakeOwui('0.11', { lolWebSearchSeeded: true, lolWebSearchUnseeded: true, lolDateLineSeeded: true, system: 'x' });
    const exec = owui.page.executeJavaScript;
    owui.page.executeJavaScript = (code) => (owui.down ? Promise.reject(new Error('Open WebUI is restarting')) : exec(code));
    let conn = null;
    const sh = fakeShell(owui, { blender: () => conn });
    await sh.ensureAuthenticated();               // signed in, mcpo not up yet
    conn = { url: 'http://127.0.0.1:8765', apiKey: 'k' }; owui.down = true;
    assert.equal(await sh.maybeSeedBlender(), false, "mcpo's 'ready' push while Open WebUI restarts: nothing written");
    owui.down = false;
    await sh.ensureAuthenticated();               // the restarted page's load (same port: a reload, still signed in)
    assert.deepEqual(owui.ui.tools, ['server:lol-blender'], 'selected at the next load');
});

// OWUI_COOKIE_PLAN (the owner's yes of 2026-12-21): Open WebUI 0.14.2 and later keep the sign-in in a cookie only.
test('the page\'s sign-in headers: the token when there is one, else none (the cookie goes by itself)', () => {
    const line = appSignIn().split('\n')[0];
    const headers = (storage) => new Function('window', `${line}\nconst text = OWUI_AUTH_HEADERS_JS; return eval(text + '; H');`)({ localStorage: storage });
    // OWUI_AUTH_HEADERS_JS is text run in Open WebUI's page: evaluate it there, with and without a token.
    assert.deepEqual(headers({ token: 'abc' }), { authorization: 'Bearer abc' }, 'up to 0.14.1: the token');
    assert.deepEqual(headers({}), {}, '0.14.2 and later: no header, the cookie is sent by the page itself');
    assert.deepEqual(headers(undefined), {}, 'no localStorage at all: no header');
});

for (const version of ['0.11', '0.10']) {
    test(`a page signed in by its cookie only (OWUI ${version} shape, as 0.14.2+): the three writes run, with no header`, async () => {
        const owui = fakeOwui(version, { webSearch: 'always', lolWebSearchSeeded: true, theme: 'dark' }, { token: null, cookie: true });
        assert.equal(await owui.run(), 'set', 'web search undone');
        assert.equal(await owui.seedDate(), 'set', 'the date line written');
        assert.equal(await owui.seedBlender(), 'set', 'the Blender tools selected');
        assert.equal(owui.ui.webSearch ?? null, null);
        assert.equal(owui.ui.system, DATE_LINE);
        assert.deepEqual(owui.ui.tools, ['server:lol-blender']);
        assert.equal(owui.ui.theme, 'dark');
        assert.ok(owui.sent.length >= 6 && owui.sent.every((h) => h === null), 'no authorization header was sent');
    });
}

test('the sign-in on 0.14.2+: a page signed in by its cookie is shown at its first load, with no reload', async () => {
    const owui = fakeOwui('0.11', { lolWebSearchSeeded: true, lolWebSearchUnseeded: true, lolDateLineSeeded: true, system: 'x' }, { token: null, cookie: true });
    const sh = fakeShell(owui, { blender: null });
    await sh.ensureAuthenticated();
    assert.deepEqual([sh.reloads, sh.renders], [0, 1], 'shown at once (it waited minutes for a token that never comes)');
});

test('the sign-in not there yet: the client asks again from its own page, then reloads once it lands; a refused token is dropped', async () => {
    const owui = fakeOwui('0.11', { lolWebSearchSeeded: true, lolWebSearchUnseeded: true, lolDateLineSeeded: true, system: 'x' }, { token: null, cookie: false });
    const sh = fakeShell(owui, { blender: null });
    const asked = () => owui.sent.length;
    setTimeout(() => { owui.cookie = true; }, 600); // the page's automatic sign-in lands after a few of the client's asks
    const t0 = Date.now();
    await sh.ensureAuthenticated();
    assert.ok(Date.now() - t0 < 3000, 'it stopped waiting when the sign-in landed, not after 20 s');
    assert.ok(asked() >= 3, `asked again while waiting (${asked()} requests)`);
    assert.deepEqual([sh.reloads, sh.renders], [1, 0], 'one reload, so Open WebUI boots signed in');
    await sh.ensureAuthenticated(); // the reload's load
    assert.deepEqual([sh.reloads, sh.renders], [1, 1], 'then shown');
    // A token Open WebUI refuses (an older secret, a reset database): dropped, and the page reloaded to sign in again.
    const stale = fakeOwui('0.11', {}, { token: 'old', tokenValid: false });
    const sh2 = fakeShell(stale, { blender: null });
    await sh2.ensureAuthenticated();
    assert.deepEqual([stale.storage.token, sh2.reloads, sh2.renders], [undefined, 1, 0], 'the token removed, one reload');
});

test('Blender tools: a read that fails or is not JSON writes nothing', async () => {
    for (const o of [fakeOwui('0.11', { theme: 'dark' }, { readFails: true }), fakeOwui('0.11', { theme: 'dark' }, { readNotJson: true }), fakeOwui('0.11', { theme: 'dark' }, { token: null })]) {
        const r = await o.seedBlender();
        assert.ok(r === 'na' || r.startsWith('err:'), r);
        assert.equal(o.writes, 0);
        assert.deepEqual(o.ui, { theme: 'dark' });
    }
});

// The one reload of an Open WebUI page that loaded while its farm was not answering (reloadIfFarmBack,
// 2026-10-07: OWUI reads the model list only as its page loads). Sliced out of app.js with the state it
// reads; `set` restates onSidecarState's reset, which the test checks is still in the source.
function farmBackScope() {
    const start = APP_JS.indexOf('let loadedWithoutFarm');
    const end = APP_JS.indexOf('// ---- first-run / update download');
    assert.ok(start > 0 && end > start, 'reloadIfFarmBack moved — update the extraction anchors');
    const sh = { reloads: 0, farm: null, load: null };
    const els = { webview: { addEventListener: (ev, fn) => { if (ev === 'did-finish-load') sh.load = fn; }, reload: () => { sh.reloads++; } } };
    const scope = new Function('els', 'activeFarm', `let webviewAuthed = false, sidecarState = null;\n${APP_JS.slice(start, end)}\n`
        + "return { reloadIfFarmBack, set(authed, s) { webviewAuthed = authed; sidecarState = s; if (s.status !== 'ready') loadedWithoutFarm = false; } };");
    return Object.assign(sh, scope(els, () => sh.farm));
}

test('Open WebUI loaded with no farm: one reload once that farm answers, and none otherwise', () => {
    assert.ok(APP_JS.includes("sidecarState = s; if (s.status !== 'ready') loadedWithoutFarm = false;"), 'the reset `set` restates');
    const ready = { status: 'ready' };
    const up = { healthy: true, _stale: false };
    let sh = farmBackScope();
    sh.set(true, ready); sh.load();                     // the page loads while no farm answers
    sh.reloadIfFarmBack();
    assert.equal(sh.reloads, 0, 'the farm is still silent');
    for (const notYet of [{ ...up, _stale: true }, { ...up, healthy: false }]) {
        sh.farm = notYet; sh.reloadIfFarmBack();
        assert.equal(sh.reloads, 0, 'a stale or unhealthy farm is not back');
    }
    sh.farm = up; sh.reloadIfFarmBack();
    assert.equal(sh.reloads, 1, 'back: one reload, so the model list fills');
    sh.reloadIfFarmBack();
    assert.equal(sh.reloads, 1, 'and only one');

    sh = farmBackScope();
    sh.farm = up; sh.set(true, ready); sh.load(); sh.reloadIfFarmBack();
    assert.equal(sh.reloads, 0, 'a page loaded with the farm answering is never reloaded');

    sh = farmBackScope();
    sh.set(false, ready); sh.load(); sh.farm = up; sh.reloadIfFarmBack();
    assert.equal(sh.reloads, 0, 'not signed in yet: ensureAuthenticated reloads that page itself');
    sh.set(true, ready); sh.reloadIfFarmBack();
    assert.equal(sh.reloads, 1, 'then the next farm list does it');

    sh = farmBackScope();
    sh.set(true, ready); sh.load();
    sh.set(true, { status: 'restarting' }); sh.set(true, ready); sh.farm = up; sh.reloadIfFarmBack();
    assert.equal(sh.reloads, 0, 'Open WebUI restarted in between: its new page loads by itself');
});

test('the rehearsal\'s cleanup removes a junction, never what it points to (review 2026-12-16 L3)', () => {
    const os = require('os');
    const { removeTree } = require('./rehearsal/remove-tree.js');
    const base = fs.mkdtempSync(path.join(os.tmpdir(), 'lol-unit-rmtree-'));
    try {
        // As the rehearsal: the released sidecar outside the folder, a client's userData/sidecar a junction to it.
        const sidecar = path.join(base, 'sidecar'); fs.mkdirSync(path.join(sidecar, 'python'), { recursive: true });
        fs.writeFileSync(path.join(sidecar, 'launcher.py'), 'x'); fs.writeFileSync(path.join(sidecar, 'python', 'python.exe'), 'x');
        const root = path.join(base, 'lol-rehearsal-x'); const ud = path.join(root, 'client0', 'userData');
        fs.mkdirSync(ud, { recursive: true }); fs.writeFileSync(path.join(root, 'client0', 'owui.log'), 'x');
        fs.symlinkSync(sidecar, path.join(ud, 'sidecar'), 'junction');
        assert.ok(fs.lstatSync(path.join(ud, 'sidecar')).isSymbolicLink(), 'Node reports the junction as a link');
        const ro = path.join(root, 'read-only.txt'); fs.writeFileSync(ro, 'x'); fs.chmodSync(ro, 0o444);
        removeTree(root);
        assert.ok(!fs.existsSync(root), 'the rehearsal\'s folder is gone');
        assert.ok(fs.existsSync(path.join(sidecar, 'launcher.py')) && fs.existsSync(path.join(sidecar, 'python', 'python.exe')), 'the sidecar is whole');
    } finally { fs.rmSync(base, { recursive: true, force: true }); }
});

(async () => {
    for (const { name, fn } of tests) {
        try { await fn(); console.log(`  ok  ${name}`); passed++; }
        catch (e) { console.error(`  FAIL ${name}\n       ${e.message}`); process.exitCode = 1; }
    }
    console.log(`\n${passed} passed`);
})();
