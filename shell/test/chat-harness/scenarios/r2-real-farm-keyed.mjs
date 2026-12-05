// @ts-check
// TEST_AUTOMATION_PLAN step 2: the client against a REAL farm with a password (archive D13, G7): the real seat gate
// checks the client's Bearer, refuses a wrong one, and the client says so and recovers.
//
// Run with `node test/chat-harness/run.js --real-farm` against a scratch farm whose password is the harness's own
// (`"proxy": { …, "masterKey": "harness-pw" }`): run.js sees `requiresKey` in its /lol/self and runs only these
// (needsFarm:'real-keyed'), the page's keyed mode pointed at the farm's gate. A farm with no password runs r1-* instead.

const FARM_ERRORS = [/Failed to load resource/, /net::ERR_/];
const LONG = 240000;

const self = async (/** @type {any} */ h) => (await fetch(`http://127.0.0.1:${h.ports.self}/lol/self`)).json();

/** The last assistant row, once it has stopped moving. */
const waitSettled = (/** @type {any} */ h, /** @type {number} */ timeout) => h.waitFor(() => {
    const rows = document.querySelectorAll('.chat-msg.assistant');
    const row = rows[rows.length - 1];
    if (!row) return null;
    const status = row.getAttribute('data-status');
    if (!status || status === 'streaming') return null;
    const body = row.querySelector('.chat-body');
    const note = row.querySelector('.chat-msg-note');
    return { status, text: body ? body.textContent : '', note: note ? note.textContent.trim() : '' };
}, { timeout });

/** The last assistant record, straight out of the store. */
const lastRecord = (/** @type {any} */ h) => h.eval(async () => {
    const app = window.LolChat.app;
    if (!app.state.threadId) return null;
    const path = await app.repo.getPath(app.state.threadId);
    for (let i = path.length - 1; i >= 0; i--) if (path[i].role === 'assistant') return path[i];
    return null;
});

/** The model picker, once the farm reached the page: its options' values and labels. */
const picker = (/** @type {any} */ h) => h.eval(() => {
    const select = /** @type {HTMLSelectElement|null} */ (document.getElementById('chat-model'));
    return select ? Array.prototype.map.call(select.options, (o) => ({ value: o.value, label: o.textContent })) : [];
});

/** A keyed page (the harness's password, sent to the farm's gate) with the farm's model in the picker. */
async function openKeyed(/** @type {any} */ h, /** @type {string} */ model) {
    await h.reload({ farm: 'keyed' });
    await h.waitFor((m) => {
        const select = /** @type {HTMLSelectElement|null} */ (document.getElementById('chat-model'));
        return !!(window.__lolFarm && select && Array.prototype.some.call(select.options, (o) => o.value === m)) || null;
    }, { args: [model], timeout: 30000 });
}

export default [
    {
        name: 'r2-a-farm-with-a-password-answers-the-client-that-has-it',
        needsFarm: 'real-keyed',
        timeoutMs: LONG + 30000,
        allowConsoleErrors: FARM_ERRORS,
        async run(h) {
            const snap = await self(h);
            h.eq(snap.requiresKey, true, 'the farm says it has a password');
            // Without the password the gate itself refuses: nothing reaches the model.
            const bare = await fetch(`http://127.0.0.1:${h.ports.proxy}/v1/models`);
            h.eq(bare.status, 401, `the gate refuses a request with no password: HTTP ${bare.status}`);
            await openKeyed(h, snap.backend.alias);
            await h.submit('Answer with one English word: what colour is a ripe banana?');
            const reply = await waitSettled(h, LONG);
            h.eq(reply.status, 'done', `the reply finished: ${reply.note || reply.text.slice(0, 120)}`);
            h.assert(/yellow/i.test(reply.text), `answered through the gate with the password: "${reply.text.slice(0, 120)}"`);
        },
    },

    {
        // The farm's password changed under the client (archive G7, D16's "a typed one is asked again"): the picker and
        // the reply say a password is wrong, nothing is generated, and the right one recovers at once.
        name: 'r2-a-wrong-password-is-said-and-the-right-one-recovers',
        needsFarm: 'real-keyed',
        timeoutMs: LONG + 60000,
        allowConsoleErrors: [...FARM_ERRORS, /401/],
        async run(h) {
            const snap = await self(h);
            await openKeyed(h, snap.backend.alias);
            await h.setFarm({ _key: 'not-the-password' });
            for (let i = 0; i < 2; i++) { await h.publishFarm(); await h.sleep(150); }
            await h.waitFor(() => {
                const select = /** @type {HTMLSelectElement|null} */ (document.getElementById('chat-model'));
                return select && select.options.length === 1 && select.options[0].textContent === 'password refused' ? true : null;
            }, { timeout: 30000 });
            h.eq((await picker(h)).map((/** @type {any} */ o) => o.label), ['password refused'], 'the picker says the password was refused');
            await h.submit('let me in');
            const refused = await waitSettled(h, 60000);
            const rec = await lastRecord(h);
            h.eq(rec.error && rec.error.kind, 'auth', `a wrong password is an auth note (${rec.error && rec.error.message})`);
            h.assert(refused.text === '' || !/yellow|banana/i.test(refused.text), 'and nothing was generated');

            await h.setFarm({ _key: 'harness-pw' });
            await h.publishFarm();
            await h.waitFor((m) => {
                const select = /** @type {HTMLSelectElement|null} */ (document.getElementById('chat-model'));
                return select && Array.prototype.some.call(select.options, (o) => o.value === m) ? true : null;
            }, { args: [snap.backend.alias], timeout: 30000 });
            await h.submit('Answer with one English word: what colour is grass?');
            const reply = await waitSettled(h, LONG);
            h.eq(reply.status, 'done', 'the right password: the next question is answered');
            h.assert(/green/i.test(reply.text), `by the model: "${reply.text.slice(0, 120)}"`);
            h.note(`refused: "${refused.note.slice(0, 90)}"`);
        },
    },
];
