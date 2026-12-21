// Open WebUI's sign-in with no password (WEBUI_AUTH=false) from a test script: the release check and the class
// rehearsal (OWUI_COOKIE_PLAN). From 0.14.2 a sign-in that looks like a browser's (Sec-Fetch-*, Origin, Referer) must
// come from Open WebUI's own page and returns no token (its cookie holds it): Node's fetch sends Sec-Fetch-Mode, and got
// 403 "Invalid request origin" on 0.14.3 (utils/asgi_middleware.py, utils/sessions.py is_browser_request). A plain
// http.request sends none of them and gets the token in the answer, as 0.14.0 gives it to both. The token from the
// answer, else from its Set-Cookie. Its page signs in at the same moment on a first start, both making the one user:
// the loser gets a 503 (seen 2026-12-05). A few tries, then null. The calls after it send `authorization: Bearer` and
// no cookie, which 0.14.3 answers from Node's fetch too.
const http = require('http');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function signInOnce(url) {
    return new Promise((resolve) => {
        const body = JSON.stringify({ email: 'admin@localhost', password: '' });
        const r = http.request(`${url}/api/v1/auths/signin`, { method: 'POST', headers: { 'content-type': 'application/json', 'content-length': Buffer.byteLength(body) } }, (res) => {
            let s = ''; res.setEncoding('utf8'); res.on('data', (d) => { s += d; });
            res.on('end', () => {
                if (res.statusCode !== 200) return resolve({ status: res.statusCode, token: null });
                let tok = null; try { tok = JSON.parse(s).token || null; } catch { /* not JSON */ }
                const cookie = [].concat(res.headers['set-cookie'] || []).map((c) => /^token=([^;]+)/.exec(c)).find(Boolean);
                resolve({ status: 200, token: tok || (cookie ? cookie[1] : null) });
            });
        });
        r.on('error', (e) => resolve({ status: e.code || 'error', token: null }));
        r.setTimeout(10000, () => { r.destroy(); resolve({ status: 'timeout', token: null }); });
        r.end(body);
    });
}

async function owuiSignIn(url, tries = 20) {
    for (let i = 0; i < tries; i++) {
        const { token } = await signInOnce(url);
        if (token) return token;
        if (i < tries - 1) await sleep(1000);
    }
    return null;
}

module.exports = { owuiSignIn, signInOnce };
